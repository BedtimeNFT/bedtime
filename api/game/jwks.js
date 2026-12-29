import { handleGame } from "../../server/router.js";

export default function handler(req, res) {
  req.url = "/api/game/jwks";
  return handleGame(req, res);
}
