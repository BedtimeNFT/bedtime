import { sqlOne } from "./db.js";
import { cooldownRemainingMs, validateUsername } from "./username.js";
import { factionCooldownRemainingMs, gameFactionId, validateFaction } from "./faction.js";

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    displayName: user.name,
    username: user.username || null,
    avatar: user.image || null,
    usernameChangedAt: user.usernameChangedAt || null,
    usernameCooldownMs: cooldownRemainingMs(user.usernameChangedAt),
    faction: user.faction || null,
    factionChangedAt: user.factionChangedAt || null,
    factionCooldownMs: user.faction ? factionCooldownRemainingMs(user.factionChangedAt) : 0,
  };
}

export function gameProfile(user) {
  return {
    id: user.id,
    username: user.username || null,
    displayName: user.name,
    avatar: user.image || null,
    emailVerified: Boolean(user.emailVerified),
    faction: user.faction || null,
    gameFaction: gameFactionId(user.faction),
    factionChangedAt: user.factionChangedAt ? Math.floor(new Date(user.factionChangedAt).getTime() / 1000) : 0,
  };
}

export async function loadUser(userId) {
  return sqlOne(`select * from "user" where id = $1`, [userId]);
}

export async function usernameAvailable(username, exceptUserId) {
  const checked = validateUsername(username);
  if (!checked.ok) return { available: false, error: checked.error };
  const row = await sqlOne(
    `select id from "user"
     where "usernameNormalized" = $1
       and ($2::text is null or id <> $2)
     limit 1`,
    [checked.key, exceptUserId || null]
  );
  return { available: !row, username: checked.username };
}

export async function setUsername({ userId, username, isChange }) {
  const user = await loadUser(userId);
  const checked = validateUsername(username);
  if (!checked.ok) {
    const error = new Error(checked.error);
    error.status = 400;
    throw error;
  }
  if (isChange && user.usernameNormalized === checked.key) {
    return user;
  }
  if (isChange && user.username) {
    const remaining = cooldownRemainingMs(user.usernameChangedAt);
    if (remaining > 0) {
      const error = new Error("Username can only be changed once every 14 days.");
      error.status = 429;
      error.cooldownMs = remaining;
      throw error;
    }
  }
  const taken = await usernameAvailable(checked.username, userId);
  if (!taken.available) {
    const error = new Error("That username is taken.");
    error.status = 409;
    throw error;
  }
  return sqlOne(
    `update "user"
     set "username" = $1,
         "usernameNormalized" = $2,
         "usernameChangedAt" = case when $4 then now() else "usernameChangedAt" end,
         "name" = case when "name" is null or "name" = '' then $1 else "name" end,
         "updatedAt" = now()
     where id = $3
     returning *`,
    [checked.username, checked.key, userId, Boolean(isChange && user.username)]
  );
}

export async function setFaction({ userId, faction }) {
  const user = await loadUser(userId);
  const checked = validateFaction(faction);
  if (!checked.ok) {
    const error = new Error(checked.error);
    error.status = 400;
    throw error;
  }
  if (user.faction === checked.faction) {
    return user;
  }
  if (user.faction) {
    const remaining = factionCooldownRemainingMs(user.factionChangedAt);
    if (remaining > 0) {
      const error = new Error("Faction can only be changed once every 30 days.");
      error.status = 429;
      error.cooldownMs = remaining;
      throw error;
    }
  }
  return sqlOne(
    `update "user"
     set "faction" = $1,
         "factionChangedAt" = now(),
         "updatedAt" = now()
     where id = $2
     returning *`,
    [checked.faction, userId]
  );
}

export async function updateProfile({ userId, displayName, avatar }) {
  const name = String(displayName || "").trim().slice(0, 40);
  if (!name) {
    const error = new Error("Display name is required.");
    error.status = 400;
    throw error;
  }
  if (name.includes("@")) {
    const error = new Error("Display name cannot contain an email address.");
    error.status = 400;
    throw error;
  }
  let image = avatar == null ? null : String(avatar).trim();
  if (image === "") image = null;
  if (image && image.length > 120_000) {
    const error = new Error("Avatar is too large.");
    error.status = 400;
    throw error;
  }
  if (
    image &&
    !/^https:\/\//i.test(image) &&
    !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(image)
  ) {
    const error = new Error("Avatar must be an https URL or a small image upload.");
    error.status = 400;
    throw error;
  }
  return sqlOne(
    `update "user"
     set "name" = $1, "image" = $2, "updatedAt" = now()
     where id = $3
     returning *`,
    [name, image, userId]
  );
}
