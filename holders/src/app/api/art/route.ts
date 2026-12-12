import { connection } from "next/server";

import { ipfsToHttp } from "@/lib/creation";

export async function GET(request: Request) {
  await connection();
  const uri = new URL(request.url).searchParams.get("uri") || "";
  const urls = ipfsToHttp(uri).filter((url) => url.startsWith("https://"));
  if (!uri.startsWith("ipfs://") || urls.length === 0) {
    return new Response("Bad artwork address", { status: 400 });
  }

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(8_000),
        headers: { accept: "image/avif,image/webp,image/png,image/jpeg,image/*" },
      });
      const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!response.ok || !type.startsWith("image/") || !response.body) continue;
      return new Response(response.body, {
        status: 200,
        headers: {
          "Content-Type": type,
          "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      });
    } catch {
      continue;
    }
  }

  return new Response("Artwork unavailable", { status: 404 });
}
