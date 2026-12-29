const REQUIRED_CORE = ["DATABASE_URL", "BETTER_AUTH_SECRET"];

function trim(value) {
  return String(value || "").trim();
}

export function getConfig() {
  const databaseUrl = trim(process.env.DATABASE_URL);
  const authSecret = trim(process.env.BETTER_AUTH_SECRET);
  const missing = [];
  if (!databaseUrl) missing.push("DATABASE_URL");
  if (!authSecret) missing.push("BETTER_AUTH_SECRET");

  const googleClientId = trim(process.env.GOOGLE_CLIENT_ID);
  const googleClientSecret = trim(process.env.GOOGLE_CLIENT_SECRET);
  const resendApiKey = trim(process.env.RESEND_API_KEY);
  const emailFrom = trim(process.env.EMAIL_FROM) || "Bedtime Creations <accounts@bedtimecreations.com>";
  const mailSink = trim(process.env.MAIL_SINK) === "1";

  return {
    configured: missing.length === 0,
    missing,
    databaseUrl,
    authSecret,
    authUrl: trim(process.env.BETTER_AUTH_URL),
    googleEnabled: Boolean(googleClientId && googleClientSecret),
    googleClientId,
    googleClientSecret,
    emailEnabled: Boolean(resendApiKey) || mailSink,
    resendApiKey,
    emailFrom,
    mailSink,
    rpcUrl: trim(process.env.ETH_RPC_URL) || "https://cloudflare-eth.com",
    alchemyApiKey: trim(process.env.ALCHEMY_API_KEY),
    islandDeedContract: trim(process.env.ISLAND_DEED_CONTRACT),
    gameJwtSecret: trim(process.env.GAME_JWT_SECRET) || authSecret,
    publicOrigin: trim(process.env.PUBLIC_ORIGIN),
  };
}

export function missingConfigPayload() {
  const config = getConfig();
  return {
    configured: false,
    missing: config.missing,
    message:
      "Bedtime accounts are not configured on this deployment yet. Add the missing environment variables, then redeploy.",
  };
}

export { REQUIRED_CORE };
