import type { Request, Response } from "express";

const AEROFIX_API_KEY = process.env.AEROFIX_API_KEY ?? "";

export function isAerofixPartnerEnabled() {
  return Boolean(AEROFIX_API_KEY);
}

/** Bearer-token auth for Aerofix Pro2 and other mobile companion apps. */
export function requireAerofixApiKey(req: Request, res: Response, next: () => void) {
  if (!AEROFIX_API_KEY) {
    return res.status(503).json({ error: "Mobile partner API is not configured on this server." });
  }

  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== AEROFIX_API_KEY) {
    return res.status(401).json({ error: "Invalid or missing API key." });
  }

  next();
}