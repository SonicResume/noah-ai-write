import { createHmac, timingSafeEqual } from "crypto";

export function verifyContactChallenge(
  token: unknown,
  answer: unknown
): boolean {
  const secret = process.env.CONTACT_VERIFICATION_SECRET;

  if (!secret || typeof token !== "string" ||
      typeof answer !== "string" || token.length > 250) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 5) return false;

  const [a, b, expires, nonce, signature] = parts;

  if (!/^[a-f0-9]{64}$/.test(signature)) return false;

  const expiry = Number(expires);
  if (!Number.isFinite(expiry) || Date.now() >= expiry) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(`${a}.${b}.${expires}.${nonce}`)
    .digest("hex");

  if (!timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expected, "hex")
  )) return false;

  return /^\d{1,3}$/.test(answer.trim()) &&
    Number(answer) === Number(a) + Number(b);
}
