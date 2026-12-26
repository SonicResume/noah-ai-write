import nodemailer from "nodemailer";

export function getEmailTransport() {
  const { SMTP_HOST, SMTP_USER } = process.env;
  const SMTP_PASS = process.env.SMTP_PASS || process.env.EMAIL_PASS;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    throw new Error("Email service configuration incomplete");
  }

  const port = Number(process.env.SMTP_PORT || 587);

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
}

export function isValidEmail(value: unknown): value is string {
  return typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value);
}

export function getEmailSender() {
  return {
    name: "AI Writer | SonicResume Group",
    address: process.env.SMTP_USER!,
  };
}
