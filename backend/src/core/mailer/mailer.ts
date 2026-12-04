import { logger } from "../logger/logger";

export interface ResetEmailPayload {
  to: string;
  name: string;
  token: string;
  expiresMinutes: number;
}

/**
 * Sends a password reset code via Resend API when RESEND_API_KEY is configured,
 * otherwise logs a structured delivery event (without leaking the code in production).
 */
export async function sendPasswordResetEmail(
  payload: ResetEmailPayload,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "Rido <no-reply@rido.app>";

  if (apiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [payload.to],
          subject: "Your Rido password reset code",
          text: `Hi ${payload.name},\n\nYour Rido password reset code is: ${payload.token}\nThis code expires in ${payload.expiresMinutes} minutes.\n\nIf you did not request this, you can safely ignore this email.`,
        }),
      });
      if (res.ok) return true;
      logger.warn(
        { status: res.status, to: payload.to },
        "Password reset email provider returned non-OK status",
      );
      return false;
    } catch (err) {
      logger.error({ err, to: payload.to }, "Failed to send password reset email");
      return false;
    }
  }

  logger.info(
    {
      to: payload.to,
      expiresMinutes: payload.expiresMinutes,
      ...(process.env.NODE_ENV === "development" ? { devCode: payload.token } : {}),
    },
    "Password reset code generated (configure RESEND_API_KEY for email delivery)",
  );
  return false;
}
