import { handleAccount } from "../../server/router.js";

export default function handler(req, res) {
  return handleAccount(req, res);
}
