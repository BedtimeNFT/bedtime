import { sqlOne } from "./db.js";

const MAX_SAVE_BYTES = 200_000;

export async function getSave(userId, slot = "default") {
  return sqlOne(
    `select slot, version, payload, updated_at as "updatedAt"
     from cloud_saves where user_id = $1 and slot = $2`,
    [userId, slot]
  );
}

export async function putSave({ userId, slot = "default", version, payload }) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    const error = new Error("Save payload must be a JSON object.");
    error.status = 400;
    throw error;
  }
  if (typeof slot !== "string" || !/^[A-Za-z0-9_-]{1,32}$/.test(slot)) {
    const error = new Error("Save slot must be 1-32 letters, numbers, _ or -.");
    error.status = 400;
    throw error;
  }
  const encoded = JSON.stringify(payload);
  if (encoded.length > MAX_SAVE_BYTES) {
    const error = new Error("Save payload is too large.");
    error.status = 413;
    throw error;
  }
  const current = await getSave(userId, slot);
  if (!current) {
    if (version != null && Number(version) !== 0) {
      const error = new Error("No save exists yet. Start from version 0.");
      error.status = 409;
      throw error;
    }
    const count = await sqlOne(`select count(*)::int as n from cloud_saves where user_id = $1`, [userId]);
    if (count.n >= 10) {
      const error = new Error("Too many save slots.");
      error.status = 400;
      throw error;
    }
    const created = await sqlOne(
      `insert into cloud_saves (user_id, slot, version, payload)
       values ($1, $2, 1, $3::jsonb)
       on conflict (user_id, slot) do nothing
       returning slot, version, payload, updated_at as "updatedAt"`,
      [userId, slot, encoded]
    );
    return created || conflict(userId, slot);
  }
  if (Number(version) !== Number(current.version)) {
    const error = new Error("Save version conflict.");
    error.status = 409;
    error.current = current;
    throw error;
  }
  const updated = await sqlOne(
    `update cloud_saves
     set version = version + 1, payload = $3::jsonb, updated_at = now()
     where user_id = $1 and slot = $2 and version = $4
     returning slot, version, payload, updated_at as "updatedAt"`,
    [userId, slot, encoded, current.version]
  );
  return updated || conflict(userId, slot);
}

async function conflict(userId, slot) {
  const error = new Error("Save version conflict.");
  error.status = 409;
  error.current = await getSave(userId, slot);
  throw error;
}
