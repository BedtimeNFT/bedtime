import { handleAuth } from "../../server/router.js";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(req, res) {
  return handleAuth(req, res);
}
