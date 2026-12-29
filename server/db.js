import pg from "pg";
import { getConfig } from "./config.js";

const cache = globalThis;

export function getPool() {
  const { databaseUrl } = getConfig();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!cache.__bedtimePool) {
    cache.__bedtimePool = new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
      idleTimeoutMillis: 10_000,
    });
  }
  return cache.__bedtimePool;
}

export async function sql(text, params = []) {
  const result = await getPool().query(text, params);
  return result.rows;
}

export async function sqlOne(text, params = []) {
  const rows = await sql(text, params);
  return rows[0] || null;
}
