import { betterAuth } from "better-auth";
import { createAuthMiddleware, APIError } from "better-auth/api";
import { bearer } from "better-auth/plugins";
import { isAllowedOrigin, siteOrigin } from "./origins.js";
import { getPool } from "./db.js";
import { getConfig } from "./config.js";
import { sendAccountEmail, verificationEmail, resetEmail } from "./email.js";
import { validateUsername } from "./username.js";
import { sqlOne } from "./db.js";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

async function usernameTaken(key, exceptUserId) {
  const row = await sqlOne(
    `select id from "user" where "usernameNormalized" = $1 and ($2::text is null or id <> $2) limit 1`,
    [key, exceptUserId || null]
  );
  return Boolean(row);
}

function buildAuth() {
  const config = getConfig();
  if (!config.configured) {
    throw new Error("Auth is not configured");
  }

  const socialProviders = {};
  if (config.googleEnabled) {
    socialProviders.google = {
      clientId: config.googleClientId,
      clientSecret: config.googleClientSecret,
      requireEmailVerification: true,
    };
  }

  return betterAuth({
    appName: "Bedtime Creations",
    secret: config.authSecret,
    baseURL: config.authUrl || undefined,
    database: getPool(),
    plugins: config.standalone ? [bearer({ requireSignature: true })] : [],
    trustedOrigins: config.standalone
      ? (request) => {
          // Set by server/standalone.mjs after it has checked the origin.
          const vetted = request?.headers?.get("x-bedtime-origin") || "";
          return [siteOrigin(), ...(isAllowedOrigin(vetted) ? [vetted] : [])];
        }
      : [
      "https://bedtimecreations.com",
      "https://www.bedtimecreations.com",
      "https://*.vercel.app",
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://localhost:3001",
      "http://127.0.0.1:3001",
    ],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await sqlOne(
          `update game_refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null returning id`,
          [user.id]
        );
      },
      sendResetPassword: async ({ user, url }) => {
        const mail = resetEmail({ url });
        await sendAccountEmail({ to: user.email, ...mail });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: !config.standalone,
      sendVerificationEmail: async ({ user, url }) => {
        const mail = verificationEmail({ url });
        await sendAccountEmail({ to: user.email, ...mail });
      },
    },
    socialProviders,
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google"],
      },
    },
    user: {
      additionalFields: {
        username: { type: "string", required: false },
        usernameNormalized: { type: "string", required: false, input: false },
        usernameChangedAt: { type: "date", required: false, input: false },
        faction: { type: "string", required: false, input: false },
        factionChangedAt: { type: "date", required: false, input: false },
      },
      changeEmail: { enabled: false },
    },
    session: {
      cookieCache: { enabled: !config.standalone, maxAge: 5 * 60 },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 40,
      storage: "database",
    },
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["x-forwarded-for", "x-real-ip"],
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.body?.email) {
          ctx.body.email = normalizeEmail(ctx.body.email);
        }

        if (ctx.path === "/sign-up/email") {
          const email = normalizeEmail(ctx.body?.email);
          if (!email || !email.includes("@")) {
            throw new APIError("BAD_REQUEST", { message: "A valid email is required." });
          }
          const checked = validateUsername(ctx.body?.username);
          if (!checked.ok) {
            throw new APIError("BAD_REQUEST", { message: checked.error });
          }
          if (await usernameTaken(checked.key)) {
            throw new APIError("BAD_REQUEST", { message: "That username is taken." });
          }
          ctx.body.username = checked.username;
          ctx.body.name = ctx.body.name || checked.username;
        }

        if (ctx.path === "/update-user" && ctx.body && "username" in ctx.body) {
          throw new APIError("BAD_REQUEST", { message: "Change your username from your account page." });
        }

        if (ctx.path === "/sign-in/email" && ctx.body?.email) {
          ctx.body.email = normalizeEmail(ctx.body.email);
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path === "/sign-up/email") {
          const created = ctx.context.returned?.user || ctx.context.newSession?.user;
          const checked = validateUsername(ctx.body?.username);
          if (created?.id && checked.ok) {
            await sqlOne(
              `update "user"
               set "username" = $1,
                   "usernameNormalized" = $2,
                   "name" = coalesce(nullif("name", ''), $1),
                   "updatedAt" = now()
               where id = $3
               returning id`,
              [checked.username, checked.key, created.id]
            );
          }
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            const email = normalizeEmail(user.email);
            if (!email) {
              throw new APIError("BAD_REQUEST", {
                message: "Every Bedtime account is keyed to an email address.",
              });
            }
            const next = { ...user, email };
            if (user.username) {
              const checked = validateUsername(user.username);
              if (!checked.ok) {
                throw new APIError("BAD_REQUEST", { message: checked.error });
              }
              next.username = checked.username;
              next.usernameNormalized = checked.key;
            }
            return { data: next };
          },
        },
      },
    },
  });
}

const cache = globalThis;

export function getAuth() {
  if (!cache.__bedtimeAuth) {
    cache.__bedtimeAuth = buildAuth();
  }
  return cache.__bedtimeAuth;
}

export { normalizeEmail };
