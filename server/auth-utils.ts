import type { User } from "@shared/schema";

export type SafeUser = Omit<User, "passwordHash">;

export function stripPasswordHash(user: User | undefined): SafeUser | undefined {
  if (!user) return undefined;
  const { passwordHash: _, ...safe } = user;
  return safe;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function isValidEmail(email: string): boolean {
  return EMAIL_RX.test(normalizeEmail(email));
}

/** Simple in-memory rate limiter for auth endpoints. */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || now > entry.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= max) return false;
  entry.count += 1;
  return true;
}

export function clientIp(req: { ip?: string; headers?: Record<string, string | string[] | undefined> }): string {
  const fwd = req.headers?.["x-forwarded-for"];
  if (typeof fwd === "string") return fwd.split(",")[0].trim();
  return req.ip ?? "unknown";
}

/**
 * Call this right after a successful req.login() (register or login), before
 * res.json(). Passport's req.login() regenerates the session for fixation
 * protection, which resets cookie options back to the static defaults passed
 * to the session() middleware. Those defaults use sameSite:"none" (needed
 * for the Capacitor mobile app calling the API cross-origin over HTTPS), but
 * SameSite=None without Secure is rejected by modern browsers — so on a
 * plain-HTTP request (e.g. local testing) this falls back to "lax" to keep
 * the cookie valid.
 */
export function finalizeSessionCookie(req: { secure?: boolean; session?: { cookie?: { sameSite?: boolean | "lax" | "strict" | "none" } } }): void {
  if (req.session?.cookie) {
    req.session.cookie.sameSite = req.secure ? "none" : "lax";
  }
}