// Browsers send Sec-Fetch-Dest: audio. Google Drive then returns 403 HTML,
// which the player cannot decode. This route fetches the public file as a
// normal download and streams it back as audio/mpeg.
//
// https://drive.usercontent.google.com/download?id=<ID>&export=download

const { Readable } = require("stream");
const { pipeline } = require("stream/promises");

const ID = /^[a-zA-Z0-9_-]{10,80}$/;

module.exports = async function handler(req, res) {
  const id = String((req.query && req.query.id) || "");
  if (!ID.test(id)) {
    res.status(400).end("Bad id");
    return;
  }

  const upstreamUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download`;
  const headers = { "User-Agent": "BedtimeCreations/1.0" };
  if (req.headers.range) headers.Range = req.headers.range;

  let upstream;
  try {
    upstream = await fetch(upstreamUrl, { headers });
  } catch (error) {
    res.status(502).end("Upstream failed");
    return;
  }

  const type = upstream.headers.get("content-type") || "";
  if (!type.includes("audio") || !upstream.body) {
    res.status(502).end("Not audio");
    return;
  }

  res.status(upstream.status);
  res.setHeader("Content-Type", type);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
  res.setHeader("Access-Control-Allow-Origin", "*");
  const contentRange = upstream.headers.get("content-range");
  const contentLength = upstream.headers.get("content-length");
  if (contentRange) res.setHeader("Content-Range", contentRange);
  if (contentLength) res.setHeader("Content-Length", contentLength);

  try {
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (error) {
    if (!res.headersSent) res.status(502).end("Stream failed");
    else res.destroy();
  }
};
