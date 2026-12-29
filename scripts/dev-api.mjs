import http from "node:http";
import { handleAccount, handleAuth, handleGame } from "../server/router.js";

const port = Number(process.env.API_PORT || 3001);

function applyUrl(req) {
  if (!req.url.startsWith("http")) return;
}

const server = http.createServer(async (req, res) => {
  applyUrl(req);
  try {
    if (req.url.startsWith("/api/auth")) {
      await handleAuth(req, res);
      return;
    }
    if (req.url.startsWith("/api/account")) {
      await handleAccount(req, res);
      return;
    }
    if (req.url.startsWith("/api/game") || req.url.startsWith("/.well-known/jwks.json")) {
      await handleGame(req, res);
      return;
    }
    res.statusCode = 404;
    res.end("Not found");
  } catch (error) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: error.message || "Server error" }));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Bedtime API listening on http://127.0.0.1:${port}`);
});
