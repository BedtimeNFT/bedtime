import { sqlOne } from "./db.js";

export async function rateLimit({ key, limit, windowMs }) {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowMs);
  const row = await sqlOne(
    `insert into app_rate_limit (key, count, reset_at)
     values ($1, 1, $2)
     on conflict (key) do update
       set count = case
             when app_rate_limit.reset_at <= now() then 1
             else app_rate_limit.count + 1
           end,
           reset_at = case
             when app_rate_limit.reset_at <= now() then excluded.reset_at
             else app_rate_limit.reset_at
           end
     returning count, reset_at`,
    [key, resetAt.toISOString()]
  );
  const remaining = Math.max(0, limit - row.count);
  return {
    ok: row.count <= limit,
    remaining,
    resetAt: row.reset_at,
  };
}
