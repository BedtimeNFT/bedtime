import { fromNodeHeaders } from "better-auth/node";
import { getAuth } from "./auth.js";

export async function getSession(req) {
  const auth = getAuth();
  return auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
}

export async function requireSession(req, res, json) {
  const session = await getSession(req);
  if (!session?.user) {
    json(res, 401, { error: "Sign in required" });
    return null;
  }
  return session;
}
