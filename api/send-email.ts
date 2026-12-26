import { verifyContactChallenge } from "../lib/server/contact-verification";
import {
  getEmailTransport,
  getEmailSender,
  isValidEmail
} from "../lib/server/email";

async function POST(req: Request) {
  try {
    const raw = await req.text();

    if (Buffer.byteLength(raw) > 20000) {
      return Response.json(
        { error: "Message too large." },
        { status: 413 }
      );
    }

    const { name, email, subject, message, website } =
      JSON.parse(raw);

    if (website) {
      return Response.json(
        { error: "Invalid submission." },
        { status: 400 }
      );
    }

    if (
      typeof name !== "string" ||
      !name.trim() || name.length > 150 ||
      !isValidEmail(email) ||
      typeof subject !== "string" ||
      !subject.trim() || subject.length > 150 ||
      /[\r\n]/.test(subject) ||
      typeof message !== "string" ||
      !message.trim() || message.length > 5000
    ) {
      return Response.json(
        { error: "Please complete all required fields." },
        { status: 400 }
      );
    }

    const { verificationToken, verificationAnswer } = JSON.parse(raw);

    if (!verifyContactChallenge(verificationToken, verificationAnswer)) {
      return Response.json(
        { error: "Incorrect or expired verification. Please try again." },
        { status: 400 }
      );
    }

    await getEmailTransport().sendMail({
      from: getEmailSender(),
      to: process.env.SMTP_USER,
      replyTo: email,
      subject: `AI Writer Professional Service Request: ${subject}`,
      text: [
        `Name: ${name}`,
        `Email: ${email}`,
        `Subject: ${subject}`,
        "",
        message.replace(/\\n/g, "\n")
      ].join("\n"),
    });

    return Response.json(
      { success: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return Response.json(
      { error: "Unable to send message." },
      { status: 500 }
    );
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }
  const request = new Request("http://localhost/api/send-email", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof req.body === "string"
      ? req.body : JSON.stringify(req.body ?? {})
  });
  const result = await POST(request);
  res.setHeader("Cache-Control", "no-store");
  return res.status(result.status).json(await result.json());
}
