// server/planGates.ts
// Express middleware to enforce plan-based feature limits

import type { Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import { getLimits } from "./planLimits";

// Gets the user's current plan from the users table
function getUserPlan(req: Request): string {
  const user = req.user as any;
  return user?.plan ?? "free";
}

// ── Gate: maximum aircraft in fleet ──────────────────────────────────────────
export function gateAircraftLimit(req: Request, res: Response, next: NextFunction) {
  const plan = getUserPlan(req);
  const limits = getLimits(plan);
  if (limits.maxAircraft === Infinity) return next();

  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  // Count aircraft for this user using storage
  // storage.getAircraftCount(userId) — we'll add this method
  const aircraft = (storage as any).getAircraftForUser?.(userId) ?? [];
  if (aircraft.length >= limits.maxAircraft) {
    return res.status(403).json({
      error: "plan_limit_reached",
      limit: "aircraft",
      current: aircraft.length,
      max: limits.maxAircraft,
      plan,
      upgradeMessage: `Your ${plan} plan allows up to ${limits.maxAircraft} aircraft. Upgrade to Pro for up to 5, or Enterprise for unlimited.`,
    });
  }
  next();
}

// ── Gate: work orders per month ───────────────────────────────────────────────
export function gateWorkOrderLimit(req: Request, res: Response, next: NextFunction) {
  const plan = getUserPlan(req);
  const limits = getLimits(plan);
  if (limits.maxWorkOrdersPerMonth === Infinity) return next();

  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const entries = (storage as any).getLogbookEntriesThisMonth?.(userId, startOfMonth.toISOString()) ?? [];
  if (entries.length >= limits.maxWorkOrdersPerMonth) {
    return res.status(403).json({
      error: "plan_limit_reached",
      limit: "work_orders",
      current: entries.length,
      max: limits.maxWorkOrdersPerMonth,
      plan,
      upgradeMessage: `You've used ${entries.length}/${limits.maxWorkOrdersPerMonth} work orders this month on the ${plan} plan. Upgrade to Pro for unlimited work orders.`,
    });
  }
  next();
}

// ── Gate: AI troubleshoot queries per month ────────────────────────────────
export function gateAiQueryLimit(req: Request, res: Response, next: NextFunction) {
  const plan = getUserPlan(req);
  const limits = getLimits(plan);
  if (limits.maxAiQueriesPerMonth === Infinity) return next();

  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const sessions = (storage as any).getTroubleshootSessionsThisMonth?.(userId, startOfMonth.toISOString()) ?? [];
  if (sessions.length >= limits.maxAiQueriesPerMonth) {
    return res.status(403).json({
      error: "plan_limit_reached",
      limit: "ai_queries",
      current: sessions.length,
      max: limits.maxAiQueriesPerMonth,
      plan,
      upgradeMessage: `You've used ${sessions.length}/${limits.maxAiQueriesPerMonth} AI queries this month on the ${plan} plan. Upgrade to Pro for 50/month or Enterprise for unlimited.`,
    });
  }
  next();
}

// ── Gate: API access (Enterprise only) ───────────────────────────────────────
export function gateApiAccess(req: Request, res: Response, next: NextFunction) {
  const plan = getUserPlan(req);
  const limits = getLimits(plan);
  if (!limits.canAccessApi) {
    return res.status(403).json({
      error: "plan_limit_reached",
      limit: "api_access",
      plan,
      upgradeMessage: "API access is available on the Enterprise plan only.",
    });
  }
  next();
}

// ── Gate: export capability (Pro+) ────────────────────────────────────────────
export function gateExportAccess(req: Request, res: Response, next: NextFunction) {
  const plan = getUserPlan(req);
  const limits = getLimits(plan);
  if (!limits.canExport) {
    return res.status(403).json({
      error: "plan_limit_reached",
      limit: "export",
      plan,
      upgradeMessage: "PDF export is available on Pro and Enterprise plans. Upgrade to unlock unlimited exports.",
    });
  }
  next();
}
