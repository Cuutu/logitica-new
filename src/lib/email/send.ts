import { emailFrom, isEmailConfigured } from "@/lib/email/config";

export type SendEmailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type SendEmailResult =
  | { sent: true; provider: "brevo" | "dev" }
  | { sent: false; error: string };

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = input.to.trim();
  if (!isValidEmail(to)) {
    return { sent: false, error: "Email destino inválido" };
  }

  const apiKey = process.env.BREVO_API_KEY?.trim();
  const from = emailFrom();

  if (apiKey && from.email) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: { name: from.name, email: from.email },
        to: [{ email: to }],
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text,
        replyTo: process.env.EMAIL_REPLY_TO?.trim()
          ? { email: process.env.EMAIL_REPLY_TO.trim() }
          : undefined,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { sent: false, error: body || `Brevo HTTP ${res.status}` };
    }

    return { sent: true, provider: "brevo" };
  }

  if (process.env.NODE_ENV === "development") {
    console.info("[email:dev]", {
      to,
      subject: input.subject,
      text: input.text,
    });
    return { sent: true, provider: "dev" };
  }

  return {
    sent: false,
    error: "Email no configurado (BREVO_API_KEY + EMAIL_FROM)",
  };
}

export function generateTempPassword(length = 10) {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
