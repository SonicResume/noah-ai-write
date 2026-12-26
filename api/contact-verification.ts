import { randomInt, randomUUID, createHmac } from "crypto";



async function GET() {
  const secret = process.env.CONTACT_VERIFICATION_SECRET;

  if (!secret) {
    return Response.json(
      { error: "Verification unavailable." },
      { status: 503 }
    );
  }

  const a = randomInt(2, 20);
  const b = randomInt(2, 20);
  const expires = Date.now() + 300000;
  const nonce = randomUUID();

  const payload = `${a}.${b}.${expires}.${nonce}`;
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return Response.json({
    question: `${a} + ${b}`,
    token: `${payload}.${signature}`
  }, {
    headers: { "Cache-Control": "no-store" }
  });
}

export default async function handler(req: any, res: any) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed." });
  }
  const result = await GET();
  res.setHeader("Cache-Control", "no-store");
  return res.status(result.status).json(await result.json());
}
