export function requestOrigin(request: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;
  if (configured) {
    const url = new URL(configured);
    return { domain: url.host, uri: url.origin };
  }

  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    "localhost:3847";
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto =
    forwardedProto ||
    (host.startsWith("localhost") || host.startsWith("127.0.0.1")
      ? "http"
      : "https");
  return { domain: host, uri: `${proto}://${host}` };
}

export function handoffUrl(origin: string, sessionToken: string) {
  const configured = (
    process.env.BUILDER_URL ||
    process.env.NEXT_PUBLIC_BUILDER_URL ||
    "/builder"
  ).trim();
  const url =
    configured.startsWith("http://") || configured.startsWith("https://")
      ? new URL(configured)
      : new URL(configured.startsWith("/") ? configured : `/${configured}`, origin);
  url.searchParams.set("token", sessionToken);
  return url.toString();
}
