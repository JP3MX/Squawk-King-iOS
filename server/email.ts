const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY ?? "";
const SENDGRID_FROM = process.env.SENDGRID_FROM_EMAIL ?? "noreply@squawkking.com";
const APP_URL = process.env.APP_URL ?? "http://localhost:5000";

export async function sendPasswordResetEmail(to: string, resetToken: string): Promise<boolean> {
  if (!SENDGRID_API_KEY) return false;

  const resetUrl = `${APP_URL}/#/?reset=1&email=${encodeURIComponent(to)}&token=${resetToken}`;
  const body = {
    personalizations: [{ to: [{ email: to }] }],
    from: { email: SENDGRID_FROM, name: "Squawk King IA" },
    subject: "Reset your Squawk King IA password",
    content: [{
      type: "text/html",
      value: `
        <p>You requested a password reset for Squawk King IA.</p>
        <p><a href="${resetUrl}">Click here to reset your password</a></p>
        <p>Or enter this code on the login page: <strong>${resetToken}</strong></p>
        <p>This link expires in 1 hour. If you did not request this, ignore this email.</p>
      `,
    }],
  };

  try {
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch (err) {
    console.error("[email] SendGrid error:", err);
    return false;
  }
}

export function isEmailConfigured(): boolean {
  return Boolean(SENDGRID_API_KEY);
}