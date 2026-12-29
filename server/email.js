import { sql } from "./db.js";
import { getConfig } from "./config.js";

export async function sendAccountEmail({ to, subject, text, html }) {
  const config = getConfig();
  if (config.mailSink) {
    await sql(
      `insert into mail_outbox (recipient, subject, body_text, body_html)
       values ($1, $2, $3, $4)`,
      [to, subject, text, html || null]
    );
    return { delivered: true, sink: true };
  }
  if (!config.resendApiKey) {
    const error = new Error("Email delivery is not configured");
    error.code = "EMAIL_NOT_CONFIGURED";
    throw error;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: config.emailFrom,
      to: [to],
      subject,
      text,
      html: html || undefined,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Email send failed (${response.status}): ${detail.slice(0, 200)}`);
  }
  return { delivered: true, sink: false };
}

export function verificationEmail({ url }) {
  return {
    subject: "Verify your Bedtime account",
    text: `Verify your Bedtime Creations account:\n\n${url}\n\nIf you did not create this account, you can ignore this email.`,
    html: `<p>Verify your Bedtime Creations account:</p><p><a href="${url}">Verify email</a></p><p>If you did not create this account, you can ignore this email.</p>`,
  };
}

export function resetEmail({ url }) {
  return {
    subject: "Reset your Bedtime password",
    text: `Reset your Bedtime Creations password:\n\n${url}\n\nIf you did not ask for this, you can ignore this email.`,
    html: `<p>Reset your Bedtime Creations password:</p><p><a href="${url}">Reset password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
  };
}
