import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { after, before, test } from "node:test";
import puppeteer from "puppeteer-core";
import { Wallet } from "ethers";
import { buildSiweMessage } from "../server/siweMessage.js";

const wallet = Wallet.createRandom();
const chromePath = process.env.CHROME_PATH || "/usr/bin/google-chrome";

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
    server.on("error", reject);
  });
}

async function waitFor(url, timeoutMs = 90000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

let child;
let browser;
let baseUrl;
let port;

before(async () => {
  port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  child = spawn("npx", ["react-app-rewired", "start"], {
    env: {
      ...process.env,
      BROWSER: "none",
      PORT: String(port),
      CI: "false",
      GENERATE_SOURCEMAP: "false",
      REACT_APP_ACCOUNTS_API_URL: "same-origin",
    },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  child.stdout.on("data", () => {});
  child.stderr.on("data", () => {});
  await waitFor(baseUrl, 300000);
  browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu"],
  });
});

after(async () => {
  if (browser) await browser.close();
  if (child?.pid) {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {
      child.kill("SIGTERM");
    }
  }
});

test("account wallet picker lists an injected EIP-6963 wallet and signs SIWE only", async () => {
  const page = await browser.newPage();
  const methods = [];
  const nonceMessage = buildSiweMessage({
    domain: `127.0.0.1:${port}`,
    address: wallet.address,
    uri: baseUrl,
    nonce: "testnonce",
    issuedAt: "2026-12-29T00:00:00.000Z",
  });

  await page.evaluateOnNewDocument(
    ({ address }) => {
      const listeners = new Map();
      const provider = {
        isMetaMask: false,
        isMockWallet: true,
        request: async ({ method, params }) => {
          window.__walletCalls = window.__walletCalls || [];
          window.__walletCalls.push({ method, params });
          if (method === "eth_requestAccounts" || method === "eth_accounts") return [address];
          if (method === "eth_chainId") return "0x1";
          if (method === "net_version") return "1";
          if (method === "wallet_switchEthereumChain") return null;
          if (method === "wallet_requestPermissions" || method === "wallet_getPermissions") {
            return [{ parentCapability: "eth_accounts" }];
          }
          if (method === "personal_sign") {
            window.__lastSiwe = params?.[0];
            return window.__mockSignature;
          }
          if (method === "eth_sendTransaction" || method === "eth_sendRawTransaction") {
            throw new Error("transaction requested");
          }
          return null;
        },
        on: (event, handler) => {
          const list = listeners.get(event) || [];
          list.push(handler);
          listeners.set(event, list);
        },
        removeListener: (event, handler) => {
          listeners.set(
            event,
            (listeners.get(event) || []).filter((item) => item !== handler)
          );
        },
      };
      const info = {
        uuid: "11111111-1111-4111-8111-111111111111",
        name: "Mock Browser Wallet",
        icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'></svg>",
        rdns: "com.bedtime.mockwallet",
      };
      const announce = () => {
        window.dispatchEvent(
          new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info, provider }) })
        );
      };
      window.addEventListener("eip6963:requestProvider", announce);
      announce();
      window.ethereum = provider;
    },
    { address: wallet.address }
  );

  await page.setRequestInterception(true);
  page.on("request", async (request) => {
    const url = request.url();
    if (!url.includes("/api/")) {
      request.continue();
      return;
    }
    const path = new URL(url).pathname;
    const method = request.method();
    const json = (status, body) =>
      request.respond({
        status,
        contentType: "application/json",
        body: JSON.stringify(body),
      });

    if (path === "/api/account/status") {
      return json(200, { configured: true, mailSink: true });
    }
    if (path === "/api/auth/get-session") {
      return json(200, { user: { id: "user_1", email: "hero@example.com" } });
    }
    if (path === "/api/account/me") {
      return json(200, {
        user: {
          email: "hero@example.com",
          displayName: "Hero",
          username: "Hero_1",
          emailVerified: true,
          faction: null,
        },
        wallets: [],
      });
    }
    if (path === "/api/account/nfts") {
      return json(200, { creations: [], companions: [], islandDeeds: [], warnings: [] });
    }
    if (path === "/api/account/wallets/nonce" && method === "POST") {
      return json(200, { nonce: "testnonce", message: nonceMessage });
    }
    if (path === "/api/account/wallets" && method === "POST") {
      const body = JSON.parse(request.postData() || "{}");
      methods.push({ path, body });
      return json(200, { wallets: [{ address: wallet.address }] });
    }
    return json(200, {});
  });

  const signature = await wallet.signMessage(nonceMessage);
  await page.goto(`${baseUrl}/account`, { waitUntil: "networkidle0" });
  await page.evaluate((sig) => {
    window.__mockSignature = sig;
  }, signature);

  await page.waitForSelector("button", { timeout: 20000 });
  const buttons = await page.$$("button");
  let clicked = false;
  for (const button of buttons) {
    const text = await page.evaluate((el) => el.textContent, button);
    if (text && text.includes("Link a wallet")) {
      await button.click();
      clicked = true;
      break;
    }
  }
  assert.equal(clicked, true, "Link a wallet button should be present");

  try {
    await page.waitForFunction(
      () => document.body.innerText.includes("Mock Browser Wallet"),
      { timeout: 20000 }
    );
  } catch (err) {
    const text = await page.evaluate(() => document.body.innerText);
    throw new Error(`Picker did not list the mock wallet. Page text:\n${text}\n${err.message}`);
  }

  const pickerText = await page.evaluate(() => document.body.innerText);
  assert.match(pickerText, /WalletConnect/);
  assert.match(pickerText, /Coinbase Wallet/);

  const picked = await page.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((el) =>
      (el.textContent || "").includes("Mock Browser Wallet")
    );
    if (!button) return false;
    button.click();
    return true;
  });
  assert.equal(picked, true, "Mock Browser Wallet option should be clickable");

  await page.waitForFunction(
    () => (window.__walletCalls || []).some((call) => call.method === "personal_sign"),
    { timeout: 20000 }
  );

  const calls = await page.evaluate(() => window.__walletCalls || []);
  assert.equal(
    calls.some((call) => call.method === "eth_sendTransaction" || call.method === "eth_sendRawTransaction"),
    false
  );
  const signCall = calls.find((call) => call.method === "personal_sign");
  assert.ok(signCall, "personal_sign should be requested");
  const signedPayload = signCall.params[0];
  const decoded =
    typeof signedPayload === "string" && signedPayload.startsWith("0x")
      ? Buffer.from(signedPayload.slice(2), "hex").toString("utf8")
      : signedPayload;
  assert.match(String(decoded), /free signature/);
  assert.match(String(decoded), /No transaction will be sent/);

  await page.waitForFunction(
    () => document.body.innerText.includes("Wallet linked. No transaction was sent."),
    { timeout: 20000 }
  );
  assert.equal(methods.length, 1);
  assert.equal(methods[0].body.message, nonceMessage);
  await page.close();
});
