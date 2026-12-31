import type { VercelRequest, VercelResponse } from "@vercel/node";

export default function handler(
  _req: VercelRequest,
  res: VercelResponse
) {
  return res.status(410).json({
    error: "Legacy checkout retired. Use authenticated Writer checkout."
  });
}
