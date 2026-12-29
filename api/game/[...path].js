import { handleGame } from "../../server/router.js";

export default function handler(req, res) {
  return handleGame(req, res);
}
