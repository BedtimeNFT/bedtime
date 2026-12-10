import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Resolve RainbowKit's actual dependency, including a nested install.
const require = createRequire(import.meta.url);
const rainbowRequire = createRequire(require.resolve("@rainbow-me/rainbowkit"));
const { Cuer } = await import(pathToFileURL(rainbowRequire.resolve("cuer")).href);

test("RainbowKit's QR renderer accepts a WalletConnect pairing URI", () => {
  // Synthetic pairing data; no live wallet or project credentials required.
  const uri = `wc:${"a".repeat(64)}@2?relay-protocol=irn&symKey=${"b".repeat(64)}&expiryTimestamp=2000000000`;
  for (const errorCorrection of ["low", "medium", "quartile", "high"]) {
    // Exercise the same component composition used by RainbowKit's QRCode.
    // cuer 0.0.3 + qr 0.7.2 throws "invalid border=0" here.
    const markup = renderToStaticMarkup(
      createElement(
        Cuer.Root,
        { value: uri, size: 256, errorCorrection },
        createElement(Cuer.Cells, { fill: "currentColor", radius: 1 }),
        createElement(Cuer.Finder, { fill: "currentColor", radius: 0.25 }),
      ),
    );
    assert.match(markup, /<svg\b/);
    assert.match(markup, /<path\b|<rect\b/);
    assert.doesNotMatch(markup, /NaN|Infinity/);
  }
});
