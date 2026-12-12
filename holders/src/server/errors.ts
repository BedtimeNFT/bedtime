export class GateError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "GateError";
    this.status = status;
  }
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 20_000) {
    throw new GateError("That request is too large.", 400);
  }
  if (!text) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new GateError("The request could not be read.", 400);
  }
}

const hits = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit = 40, windowMs = 60_000) {
  const now = Date.now();
  const row = hits.get(key);
  if (!row || row.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  row.count += 1;
  if (row.count > limit) {
    throw new GateError("Too many tries. Wait a minute and try again.", 429);
  }
}

export function clientKey(request: Request, bucket: string) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return `${bucket}:${forwarded || "local"}`;
}
