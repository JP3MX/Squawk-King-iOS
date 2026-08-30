import fs from "fs";
import path from "path";
import type { Express, Request, Response } from "express";
import { type Server } from "http";
import Stripe from "stripe";
import passport from "passport";
import { storage } from "./storage";
import { normalizeCaseNumber } from "@shared/caseNumbers";
import { DOMAIN_RESTRICTION_POLICY, MAINTENANCE_DISCLAIMER } from "@shared/constants";
import { insertTroubleshootSchema, insertLogbookSchema } from "@shared/schema";
import { stripPasswordHash, normalizeEmail, isValidEmail, rateLimit, clientIp, finalizeSessionCookie } from "./auth-utils";
import { sendPasswordResetEmail } from "./email";
import { getManualsStats, listManuals } from "./ia-agent/manuals";
import {
  assessDomainScope,
  buildDirectivesBlock,
  buildIASystemPrompt,
  buildOutOfDomainResponse,
  getDirectivesStatus,
  getPalmasCorpusStats,
  getAtaReferenceStats,
  searchApprovedSources,
  buildCorpusStopResponse,
  detectSessionMode,
} from "./ia-agent/agent";
import {
  buildApprovedSourcesBlock,
  formatSupportingSource,
  sourcesToReferences,
} from "./ia-agent/corpusAuthority";
import {
  formatAnalyzePrompt,
  getBase44Status,
  isBase44Enabled,
  normalizeSeverity,
  parseAgentJson,
  sendAgentMessage,
} from "./ia-agent/base44";
import { getRegulatoryStats } from "./ia-agent/regulatory";
import { TRAINING_DIR, MANUALS_DIR } from "./ia-agent/paths";
import { analyzeLocally, isLocalBrainEnabled } from "./ia-agent/localBrain";

const APP_VERSION = "1.0.8";

declare module "express-session" {
  interface SessionData { userId?: number }
}

// ── Auth middleware ───────────────────────────────────────────────────────────
// Populates req.session.userId from the authenticated passport user so every
// data route can scope strictly to the current user. Never trust client input
// for ownership.
function requireAuth(req: Request, res: Response, next: any) {
  if (req.isAuthenticated() && req.user) {
    const u = req.user as any;
    if (u.accessStatus === "suspended" && u.role !== "admin")
      return res.status(403).json({ error: "Account suspended. Contact your administrator." });
    req.session.userId = u.id;
    return next();
  }
  res.status(401).json({ error: "Unauthorized" });
}

// Gate a route behind a paid plan. Checks the `subscriptions` table (not
// users.plan) because subscriptions.status is the source of truth for
// whether a plan is actually active, past_due, or canceled — a user can
// have plan="pro" stamped on their row from a stale webhook while their
// subscription itself has since lapsed.
function requirePlan(...allowedPlans: Array<"pro" | "enterprise">) {
  return (req: Request, res: Response, next: any) => {
    const u = req.user as any;
    if (!u?.email) return res.status(401).json({ error: "Unauthorized" });

    const sub = storage.getSubscriptionByEmail(u.email);
    const effectivePlan = sub?.status === "active" ? sub.plan : "free";

    if (!allowedPlans.includes(effectivePlan as any)) {
      return res.status(402).json({
        error: "upgrade_required",
        message: `This feature requires a ${allowedPlans.join(" or ")} plan.`,
        currentPlan: effectivePlan,
      });
    }
    next();
  };
}

function requireAdmin(req: Request, res: Response, next: any) {
  if (!req.isAuthenticated() || !req.user)
    return res.status(401).json({ error: "Unauthorized" });
  if ((req.user as any).role !== "admin")
    return res.status(403).json({ error: "Admin access required" });
  req.session.userId = (req.user as any).id;
  next();
}

// ── Stripe client ─────────────────────────────────────────────────────────────
const STRIPE_SECRET_KEY      = process.env.STRIPE_SECRET_KEY ?? "";
const STRIPE_WEBHOOK_SECRET  = process.env.STRIPE_WEBHOOK_SECRET ?? "";
const APP_URL                = process.env.APP_URL ?? "http://localhost:5000";
const OPENAI_API_KEY         = process.env.OPENAI_API_KEY ?? "";

const PRICE_PRO_MONTHLY        = process.env.STRIPE_PRICE_PRO_MONTHLY        ?? "";
const PRICE_PRO_ANNUAL         = process.env.STRIPE_PRICE_PRO_ANNUAL         ?? "";
const PRICE_ENTERPRISE_MONTHLY = process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY ?? "";
const PRICE_ENTERPRISE_ANNUAL  = process.env.STRIPE_PRICE_ENTERPRISE_ANNUAL  ?? "";

let stripe: Stripe | null = null;
if (STRIPE_SECRET_KEY) {
  stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: "2026-05-27.dahlia" });
}

function subscriptionPeriodEnd(sub: Stripe.Subscription): string | undefined {
  const end = sub.items.data[0]?.current_period_end;
  return end ? new Date(end * 1000).toISOString() : undefined;
}

function planFromPriceId(priceId: string): "pro" | "enterprise" | "free" {
  if (priceId === PRICE_PRO_MONTHLY || priceId === PRICE_PRO_ANNUAL) return "pro";
  if (priceId === PRICE_ENTERPRISE_MONTHLY || priceId === PRICE_ENTERPRISE_ANNUAL) return "enterprise";
  return "free";
}

function withIaDisclaimer<T extends object>(payload: T) {
  return { ...payload, disclaimer: MAINTENANCE_DISCLAIMER };
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // Public healthcheck — used by Railway to verify the server is up
  app.get("/api/health", (_req, res) => {
    const base44 = getBase44Status();
    const palmasCorpusPath = path.join(TRAINING_DIR, "jp3-palmas-corpus.json");
    const methodologyPath = path.join(TRAINING_DIR, "jp3-palmas-methodology.md");
    const manualKnowledgePath = path.join(MANUALS_DIR, "manual-knowledge.json");
    const manualTextDir = path.join(MANUALS_DIR, "text");
    const localBrain = isLocalBrainEnabled();
    const palmasStats = getPalmasCorpusStats();
    res.json({
      ok: true,
      version: APP_VERSION,
      build: "jp3-palmas-corpus-authority",
      corpusAuthority: true,
      domainRestriction: true,
      disclaimer: MAINTENANCE_DISCLAIMER,
      ai: {
        preferred: localBrain ? "local" : base44.enabled ? "base44" : OPENAI_API_KEY ? "openai" : "none",
        localBrain,
        base44: base44.enabled,
        openai: Boolean(OPENAI_API_KEY),
      },
      iaBrain: {
        jp3Corpus: fs.existsSync(palmasCorpusPath) && palmasStats.loaded,
        palmasCorpus: palmasStats,
        methodology: fs.existsSync(methodologyPath) || fs.existsSync(path.join(TRAINING_DIR, "methodology.md")),
        manualKnowledge: fs.existsSync(manualKnowledgePath),
        manualTextExtracts: fs.existsSync(manualTextDir),
        manuals: getManualsStats(),
        regulatory: getRegulatoryStats(),
        directives: getDirectivesStatus(),
        ataReferences: getAtaReferenceStats(),
      },
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  AUTH ROUTES
  // ══════════════════════════════════════════════════════════════════════════

  const FORGOT_MSG = "If that email is registered, reset instructions have been sent.";

  // POST /api/auth/register
  app.post("/api/auth/register", (req, res) => {
    const ip = clientIp(req);
    if (!rateLimit(`register:${ip}`, 10, 15 * 60 * 1000))
      return res.status(429).json({ error: "Too many attempts. Please wait and try again." });

    const email = normalizeEmail(req.body.email ?? "");
    const name = String(req.body.name ?? "").trim();
    const password = req.body.password ?? "";
    if (!email || !name || !password)
      return res.status(400).json({ error: "email, name, and password are required" });
    if (password.length < 8)
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    if (!isValidEmail(email))
      return res.status(400).json({ error: "Invalid email format" });
    const existing = storage.getUserByEmail(email);
    if (existing)
      return res.status(409).json({ error: "An account with that email already exists" });
    const user = storage.createUserWithPassword(email, name, password);
    const safeUser = stripPasswordHash(user)!;
    req.login(safeUser, (err) => {
      if (err) return res.status(500).json({ error: "Login after register failed" });
      finalizeSessionCookie(req);
      res.json({ user: safeUser });
    });
  });

  // POST /api/auth/login
  app.post("/api/auth/login", (req, res, next) => {
    const ip = clientIp(req);
    if (!rateLimit(`login:${ip}`, 20, 15 * 60 * 1000))
      return res.status(429).json({ error: "Too many login attempts. Please wait and try again." });

    if (req.body.email) req.body.email = normalizeEmail(req.body.email);

    passport.authenticate("local", (err: any, user: any, info: any) => {
      if (err) return next(err);
      if (!user) return res.status(401).json({ error: info?.message ?? "Invalid email or password" });
      req.login(user, (err2) => {
        if (err2) return next(err2);
        finalizeSessionCookie(req);
        res.json({ user });
      });
    })(req, res, next);
  });

  // POST /api/auth/forgot-password
  app.post("/api/auth/forgot-password", async (req, res) => {
    const ip = clientIp(req);
    if (!rateLimit(`forgot:${ip}`, 8, 60 * 60 * 1000))
      return res.status(429).json({ error: "Too many requests. Please try again later." });

    const email = normalizeEmail(req.body.email ?? "");
    if (!isValidEmail(email))
      return res.status(400).json({ error: "Invalid email format" });

    const token = storage.createPasswordResetToken(email);
    const payload: Record<string, string> = { message: FORGOT_MSG };

    if (token) {
      const emailed = await sendPasswordResetEmail(email, token);
      if (!emailed && process.env.NODE_ENV === "development") {
        console.log(`[dev] Password reset token for ${email}: ${token}`);
        payload.devResetToken = token;
        payload.devNote = "Email is not configured — use this code on the reset screen (development only).";
      }
    }

    res.json(payload);
  });

  // POST /api/auth/reset-password
  app.post("/api/auth/reset-password", (req, res) => {
    const ip = clientIp(req);
    if (!rateLimit(`reset:${ip}`, 10, 15 * 60 * 1000))
      return res.status(429).json({ error: "Too many attempts. Please wait and try again." });

    const email = normalizeEmail(req.body.email ?? "");
    const token = String(req.body.token ?? "").trim();
    const password = req.body.password ?? "";

    if (!isValidEmail(email))
      return res.status(400).json({ error: "Invalid email format" });
    if (!token)
      return res.status(400).json({ error: "Reset code is required" });
    if (password.length < 8)
      return res.status(400).json({ error: "Password must be at least 8 characters" });

    const ok = storage.resetPasswordWithToken(email, token, password);
    if (!ok)
      return res.status(400).json({ error: "Invalid or expired reset code. Request a new one." });

    res.json({ message: "Password updated successfully. You can log in now." });
  });

  // POST /api/auth/logout
  app.post("/api/auth/logout", (req, res) => {
    req.logout(() => {
      req.session.destroy(() => {
        res.clearCookie("connect.sid");
        res.json({ success: true });
      });
    });
  });

  // GET /api/auth/me — returns current session user (or 401)
  app.get("/api/auth/me", (req, res) => {
    if (!req.isAuthenticated() || !req.user) return res.status(401).json({ error: "Not authenticated" });
    res.json({ user: req.user });
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  ADMIN (admin-only)
  // ══════════════════════════════════════════════════════════════════════════

  app.get("/api/admin/stats", requireAdmin, (_req, res) => {
    res.json(storage.getAdminStats());
  });

  app.get("/api/admin/users", requireAdmin, (_req, res) => {
    const rows = storage.listUsersForAdmin().map(u => {
      const { passwordHash: _, ...safe } = u;
      return safe;
    });
    res.json(rows);
  });

  app.patch("/api/admin/users/:id", requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const target = storage.getUser(id);
    if (!target) return res.status(404).json({ error: "User not found" });

    const { plan, accessStatus } = req.body as { plan?: string; accessStatus?: string };
    if (target.role === "admin" && accessStatus === "suspended")
      return res.status(400).json({ error: "Cannot suspend an admin account" });

    const updated = storage.updateUserAccess(id, { plan, accessStatus });
    if (!updated) return res.status(404).json({ error: "User not found" });
    const { passwordHash: _, ...safe } = updated;
    res.json(safe);
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  STATS & CORE (public)
  // ══════════════════════════════════════════════════════════════════════════

  app.get("/api/stats", (_req, res) => {
    res.json(storage.getStats());
  });

  app.get("/api/sessions", requireAuth, (_req, res) => {
    res.json(storage.getSessions());
  });

  // Legacy subscribe stub
  app.post("/api/subscribe", (req, res) => {
    const { plan, email } = req.body;
    res.json({ success: true, plan, email, message: `Subscribed to ${plan} plan` });
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  MANUALS LIBRARY (auth-gated — IA knowledge base)
  // ══════════════════════════════════════════════════════════════════════════

  app.get("/api/manuals", requireAuth, (_req, res) => {
    const manuals = listManuals()
      .filter(m => m.docType !== "shop_records")
      .map(m => ({
        id: m.id, fileName: m.fileName, docType: m.docType ?? "reference",
        category: m.category, sizeMB: m.sizeMB,
      }));
    res.json({ ...getManualsStats(), regulatory: getRegulatoryStats(), manuals });
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  TROUBLESHOOTER (auth-gated)
  // ══════════════════════════════════════════════════════════════════════════

  app.get("/api/troubleshoot", requireAuth, (req, res) => {
    const userId = req.session.userId!;
    let sessions = storage.getTroubleshootSessions(userId);
    const aircraftId = req.query.aircraftId ? Number(req.query.aircraftId) : null;
    if (aircraftId) sessions = sessions.filter(s => (s as any).aircraftId === aircraftId);
    res.json(sessions);
  });

  app.get("/api/troubleshoot/case/:caseNumber", requireAuth, (req, res) => {
    const caseNumber = Array.isArray(req.params.caseNumber)
      ? req.params.caseNumber[0]
      : req.params.caseNumber;
    const normalized = normalizeCaseNumber(caseNumber);
    if (!normalized) {
      return res.status(400).json({ error: "Invalid case number. Use format SK2026-0001." });
    }
    const session = storage.getTroubleshootSessionByCaseNumber(normalized, req.session.userId!);
    if (!session) return res.status(404).json({ error: `Case ${normalized} not found` });
    res.json(session);
  });

  app.get("/api/troubleshoot/:id", requireAuth, (req, res) => {
    const session = storage.getTroubleshootSession(Number(req.params.id), req.session.userId!);
    if (!session) return res.status(404).json({ error: "Session not found" });
    res.json(session);
  });

  // POST /api/troubleshoot/analyze — guided one-step-at-a-time IA diagnosis
  app.post("/api/troubleshoot/analyze", requireAuth, requirePlan("pro", "enterprise"), async (req, res) => {
    const { symptom, tailNumber, aircraftType, history } = req.body as {
      symptom?: string; tailNumber?: string; aircraftType?: string;
      history?: { role: "ai" | "mechanic"; content: string }[];
    };
    if (!symptom || symptom.trim().length < 3)
      return res.status(400).json({ error: "Please describe the discrepancy in more detail" });

    const sessionMode = detectSessionMode(symptom.trim());
    const historyText = (history ?? []).filter(t => t.role === "mechanic").map(t => t.content).join(" ");
    const corpusQuery = `${symptom.trim()} ${historyText}`.trim();

    const scope = assessDomainScope(corpusQuery);
    if (!scope.inScope) {
      return res.json(withIaDisclaimer({
        ...buildOutOfDomainResponse(sessionMode),
        aiEnabled: true,
        aiProvider: "domain",
        outOfDomainCategory: scope.category,
      }));
    }

    const corpus = searchApprovedSources(corpusQuery, aircraftType, sessionMode);

    if (isLocalBrainEnabled()) {
      const local = analyzeLocally({
        symptom: symptom.trim(),
        tailNumber,
        aircraftType,
        history,
        mode: sessionMode,
      });
      return res.json(withIaDisclaimer({ ...local, aiEnabled: true, aiProvider: "local" }));
    }

    if (!corpus.hasApprovedCoverage) {
      return res.json(withIaDisclaimer({ ...buildCorpusStopResponse(sessionMode), aiEnabled: true, aiProvider: "corpus" }));
    }

    const fallback = (msg: string) => ({
      likelyCause: msg,
      nextStep: "Add BASE44_API_KEY (Agent JP) to the server environment to enable guided AI diagnosis.",
      whyThisStep: "AI analysis is unavailable without an API key.",
      system: "ATA 20 — Standard Practices — Airframe",
      severity: "info" as const,
      sessionComplete: false,
    });

    if (!isBase44Enabled() && !OPENAI_API_KEY) {
      return res.json(withIaDisclaimer({ ...fallback("AI diagnostics require BASE44_API_KEY (Agent JP)."), aiEnabled: false }));
    }

    const systemPrompt = buildIASystemPrompt(symptom.trim(), aircraftType, sessionMode, corpus);

    try {
      const useBase44 = isBase44Enabled();
      let ai: any;
      if (useBase44) {
        const prompt = formatAnalyzePrompt({
          systemPrompt,
          symptom: symptom.trim(),
          tailNumber,
          aircraftType,
          history,
        });
        const raw = await sendAgentMessage(prompt);
        ai = parseAgentJson(raw);
        if (ai.severity) ai.severity = normalizeSeverity(ai.severity);
      } else {
        const messages: { role: string; content: string }[] = [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Aircraft: ${aircraftType ?? "Unknown"} (${tailNumber ?? "Unknown"}).\nDiscrepancy: ${symptom.trim()}` },
        ];
        for (const turn of history ?? []) {
          messages.push({ role: turn.role === "ai" ? "assistant" : "user", content: turn.content });
        }
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_API_KEY}` },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages,
            temperature: 0.1,
            max_tokens: 450,
            response_format: { type: "json_object" },
          }),
        });
        if (!response.ok) {
          const errText = await response.text();
          return res.status(502).json({ error: `OpenAI error: ${errText}` });
        }
        const data: any = await response.json();
        ai = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
      }
      if (ai.stopped) {
        return res.json(withIaDisclaimer({
          ...buildCorpusStopResponse(sessionMode),
          aiEnabled: true,
          aiProvider: useBase44 ? "base44" : "openai",
        }));
      }
      res.json(withIaDisclaimer({
        ...ai,
        corpusAuthority: true,
        sources: corpus.sources,
        supportingSource: ai.supportingSource ?? formatSupportingSource(corpus.sources),
        references: ai.references ?? sourcesToReferences(corpus.sources),
        aiEnabled: true,
        aiProvider: useBase44 ? "base44" : "openai",
      }));
    } catch (err: any) {
      console.error("AI analyze error:", err.message);
      res.status(500).json({ error: "Diagnostic failed — " + err.message });
    }
  });

  // POST /api/troubleshoot/diagnose — real AI diagnostic
  app.post("/api/troubleshoot/diagnose", requireAuth, requirePlan("pro", "enterprise"), async (req, res) => {
    const { symptom, tailNumber, aircraftType, system } = req.body;
    if (!symptom || symptom.trim().length < 5)
      return res.status(400).json({ error: "Please describe the symptom in more detail" });

    const userId = req.session.userId!;

    const scope = assessDomainScope(symptom.trim());
    if (!scope.inScope) {
      const stop = buildOutOfDomainResponse(detectSessionMode(symptom.trim()));
      const saved = storage.createTroubleshootSession({
        userId, tailNumber: tailNumber ?? "Unknown", aircraftType: aircraftType ?? "Unknown",
        symptom: symptom.trim(),
        system: system ?? "unknown",
        diagnosis: stop.likelyCause,
        resolution: JSON.stringify([stop.nextStep]),
        severity: stop.severity,
        status: "open",
      });
      return res.json(withIaDisclaimer({
        ...saved,
        ...stop,
        aiEnabled: true,
        aiProvider: "domain",
        outOfDomainCategory: scope.category,
      }));
    }

    // Local brain takes priority when enabled — matches /api/troubleshoot/analyze behavior
    if (isLocalBrainEnabled()) {
      const local: any = analyzeLocally({
        symptom: symptom.trim(),
        tailNumber,
        aircraftType,
        mode: detectSessionMode(symptom.trim()),
      });
      const diagnosis = local.likelyCause ?? "Unable to determine cause";
      const resolutionSteps = [local.nextStep].filter(Boolean);
      const saved = storage.createTroubleshootSession({
        userId, tailNumber: tailNumber ?? "Unknown", aircraftType: aircraftType ?? "Unknown",
        symptom: symptom.trim(),
        system: local.system ?? system ?? "unknown",
        diagnosis,
        resolution: JSON.stringify(resolutionSteps),
        severity: local.severity ?? "info",
        status: "open",
      });
      return res.json(withIaDisclaimer({
        ...saved,
        ai: { mostLikelyCause: diagnosis, why: local.whyThisStep ?? "", logbookNote: "" },
        aiEnabled: true,
        aiProvider: "local",
      }));
    }

    if (!isBase44Enabled() && !OPENAI_API_KEY) {
      const fallback = {
        system: system ?? "unknown",
        diagnosis: "AI diagnostics require BASE44_API_KEY (Agent JP). Add it to your environment to enable.",
        resolution: JSON.stringify(["Add BASE44_API_KEY to your environment", "Restart the server", "Re-submit the diagnostic"]),
        severity: "info" as const,
      };
      const saved = storage.createTroubleshootSession({
        userId, tailNumber: tailNumber ?? "Unknown", aircraftType: aircraftType ?? "Unknown",
        symptom: symptom.trim(), ...fallback, status: "open",
      });
      return res.json(withIaDisclaimer({ ...saved, aiEnabled: false }));
    }

    const corpus = searchApprovedSources(symptom.trim(), aircraftType);
    if (!corpus.hasApprovedCoverage) {
      const stop = buildCorpusStopResponse(corpus.mode);
      const saved = storage.createTroubleshootSession({
        userId, tailNumber: tailNumber ?? "Unknown", aircraftType: aircraftType ?? "Unknown",
        symptom: symptom.trim(),
        system: system ?? "unknown",
        diagnosis: stop.likelyCause,
        resolution: JSON.stringify([stop.nextStep, stop.whyThisStep]),
        severity: stop.severity,
        status: "open",
      });
      return res.json(withIaDisclaimer({ ...saved, ...stop, aiEnabled: true, aiProvider: "corpus" }));
    }

    try {
      const approvedBlock = buildApprovedSourcesBlock(corpus);
      const prompt = `Squawk King IA — corpus authority applies. ${DOMAIN_RESTRICTION_POLICY} ${buildDirectivesBlock()} ${MAINTENANCE_DISCLAIMER} You are NOT the technical authority.
Aircraft: ${aircraftType ?? "Unknown"} (${tailNumber ?? "Unknown"})
Squawk / Symptom: ${symptom}

Use ONLY approved sources below. Cite supporting source for every recommendation. If sources are insufficient, set stopped: true.

${approvedBlock}

Respond ONLY as valid JSON:
{
  "mostLikelyCause": "One sentence from approved sources only",
  "why": "One sentence citing the approved source",
  "supportingSource": "Primary manual/logbook/FAA citation",
  "firstChecks": ["Check from approved source 1", "Check 2", "Check 3"],
  "nextStep": "One action from approved sources",
  "severity": "info or warning or critical",
  "system": "ATA ## — Title (e.g. ATA 74 — Ignition, ATA 28 — Fuel, ATA 71 — Power Plant)",
  "references": ["citation 1", "citation 2"],
  "logbookNote": "Short logbook entry citing approved sources",
  "stopped": false
}`;

      const useBase44 = isBase44Enabled();
      let ai: any;
      if (useBase44) {
        const raw = await sendAgentMessage(prompt);
        ai = parseAgentJson(raw);
        if (ai.severity) ai.severity = normalizeSeverity(ai.severity);
      } else {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${OPENAI_API_KEY}` },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            temperature: 0.25,
            max_tokens: 450,
            response_format: { type: "json_object" },
          }),
        });

        if (!response.ok) {
          const errText = await response.text();
          return res.status(502).json({ error: `OpenAI error: ${errText}` });
        }

        const data: any = await response.json();
        const raw = data.choices?.[0]?.message?.content ?? "{}";
        ai = JSON.parse(raw);
      }

      const diagnosis = ai.mostLikelyCause ?? "Unable to determine cause";
      const resolution = JSON.stringify([
        ...(ai.firstChecks ?? []),
        ai.nextStep ?? "Consult aircraft maintenance manual",
      ]);
      const detectedSystem = ai.system ?? system ?? "unknown";
      const severity = ["info", "warning", "critical"].includes(ai.severity) ? ai.severity : "warning";

      const saved = storage.createTroubleshootSession({
        userId, tailNumber: tailNumber ?? "Unknown", aircraftType: aircraftType ?? "Unknown",
        symptom: symptom.trim(), system: detectedSystem, diagnosis,
        resolution, severity, status: "open",
      });

      res.json(withIaDisclaimer({ ...saved, ai, aiEnabled: true, aiProvider: useBase44 ? "base44" : "openai" }));
    } catch (err: any) {
      console.error("AI diagnostic error:", err.message);
      res.status(500).json({ error: "Diagnostic failed — " + err.message });
    }
  });

  app.post("/api/troubleshoot", requireAuth, (req, res) => {
    const result = insertTroubleshootSchema.safeParse({ ...req.body, userId: req.session.userId });
    if (!result.success) return res.status(400).json({ error: result.error.flatten() });
    const session = storage.createTroubleshootSession({ ...result.data, userId: req.session.userId! });
    res.json(session);
  });

  app.patch("/api/troubleshoot/:id/resolve", requireAuth, (req, res) => {
    const session = storage.resolveTroubleshootSession(Number(req.params.id), req.session.userId!);
    if (!session) return res.status(404).json({ error: "Session not found" });
    res.json(session);
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  LOGBOOK (auth-gated, user-scoped)
  // ══════════════════════════════════════════════════════════════════════════

  app.get("/api/logbook", requireAuth, (req, res) => {
    const userId = req.session.userId!;
    const aircraftId = req.query.aircraftId ? Number(req.query.aircraftId) : null;
    let entries = aircraftId
      ? storage.getLogbookEntriesByAircraft(userId, aircraftId)
      : storage.getLogbookEntries(userId);
    const tab = req.query.tab ? String(req.query.tab) : null;
    if (tab) entries = entries.filter(e => ((e as any).tab ?? "airframe") === tab);
    res.json(entries);
  });

  app.get("/api/logbook/:id", requireAuth, (req, res) => {
    const entry = storage.getLogbookEntryById(Number(req.params.id), req.session.userId!);
    if (!entry) return res.status(404).json({ error: "Entry not found" });
    res.json(entry);
  });

  // Create a full entry (validated) OR a draft when ?draft=1 / minimal body.
  app.post("/api/logbook", requireAuth, (req, res) => {
    const userId = req.session.userId!;
    const isDraft = req.query.draft === "1" || req.body?.draft === true;
    if (isDraft) {
      const { tailNumber, aircraftType, aircraftId, tab, entryType, title, mechanicName } = req.body ?? {};
      const entry = storage.createDraftLogbookEntry({
        userId, tailNumber: tailNumber ?? "", aircraftType: aircraftType ?? "",
        aircraftId: aircraftId ?? null, tab, entryType, title, mechanicName,
      });
      return res.json(entry);
    }
    const result = insertLogbookSchema.safeParse(req.body);
    if (!result.success) return res.status(400).json({ error: result.error.flatten() });
    const entry = storage.createLogbookEntry({ ...result.data, userId });
    res.json(entry);
  });

  app.delete("/api/logbook/:id", requireAuth, (req, res) => {
    storage.deleteLogbookEntry(Number(req.params.id), req.session.userId!);
    res.json({ success: true });
  });

  // ══════════════════════════════════════════════════════════════════════════
  //  STRIPE ROUTES
  // ══════════════════════════════════════════════════════════════════════════

  // GET /api/subscription/status — use auth session, not email param
  app.get("/api/subscription/status", requireAuth, (req, res) => {
    const email = (req.user as any).email;
    const sub = storage.getSubscriptionByEmail(email);
    if (!sub) return res.json({ plan: (req.user as any).plan ?? "free", status: "inactive", email });
    res.json(sub);
  });

  // POST /api/stripe/create-checkout
  app.post("/api/stripe/create-checkout", requireAuth, async (req, res) => {
    if (!stripe) {
      return res.status(503).json({
        error: "stripe_not_configured",
        message: "STRIPE_SECRET_KEY is not set. Add it to enable payments.",
      });
    }

    const email = (req.user as any).email;
    const { plan, billing = "monthly" } = req.body;
    if (!plan) return res.status(400).json({ error: "plan is required" });
    if (!["pro", "enterprise"].includes(plan)) return res.status(400).json({ error: "invalid plan" });

    const priceId =
      plan === "pro"
        ? billing === "annual" ? PRICE_PRO_ANNUAL : PRICE_PRO_MONTHLY
        : billing === "annual" ? PRICE_ENTERPRISE_ANNUAL : PRICE_ENTERPRISE_MONTHLY;

    if (!priceId) {
      return res.status(503).json({
        error: "price_not_configured",
        message: `STRIPE_PRICE_${plan.toUpperCase()}_${(billing as string).toUpperCase()} is not set.`,
      });
    }

    try {
      let customerId: string | undefined;
      const existing = storage.getSubscriptionByEmail(email);
      if (existing?.stripeCustomerId) {
        customerId = existing.stripeCustomerId;
      } else {
        const customer = await stripe.customers.create({ email, metadata: { app: "squawk-king-ia" } });
        customerId = customer.id;
        storage.upsertSubscription({ email, stripeCustomerId: customerId, plan: "free", status: "inactive" });
      }

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        subscription_data: {
          trial_period_days: plan === "pro" ? 7 : undefined,
          metadata: { app: "squawk-king-ia", plan, email },
        },
        success_url: `${APP_URL}/#/pricing?session_id={CHECKOUT_SESSION_ID}&success=1`,
        cancel_url:  `${APP_URL}/#/pricing?canceled=1`,
        metadata: { plan, email, billing },
        allow_promotion_codes: true,
      });

      res.json({ url: session.url, sessionId: session.id });
    } catch (err: any) {
      console.error("Stripe checkout error:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/stripe/create-portal
  app.post("/api/stripe/create-portal", requireAuth, async (req, res) => {
    if (!stripe) return res.status(503).json({ error: "stripe_not_configured" });
    const email = (req.user as any).email;
    const sub = storage.getSubscriptionByEmail(email);
    if (!sub?.stripeCustomerId) return res.status(404).json({ error: "No Stripe customer found" });
    try {
      const session = await stripe.billingPortal.sessions.create({
        customer: sub.stripeCustomerId,
        return_url: `${APP_URL}/#/pricing`,
      });
      res.json({ url: session.url });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // POST /api/stripe/webhook
  app.post("/api/stripe/webhook", async (req: Request, res: Response) => {
    if (!stripe) return res.status(503).json({ error: "stripe_not_configured" });

    const sig = req.headers["stripe-signature"] as string;
    let event: Stripe.Event;

    try {
      const payload = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
      if (STRIPE_WEBHOOK_SECRET) {
        event = stripe.webhooks.constructEvent(payload, sig, STRIPE_WEBHOOK_SECRET);
      } else {
        event = JSON.parse(payload.toString()) as Stripe.Event;
      }
    } catch (err: any) {
      console.error("Webhook verification failed:", err.message);
      return res.status(400).json({ error: `Webhook error: ${err.message}` });
    }

    console.log(`[Stripe Webhook] ${event.type}`);

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object as Stripe.Checkout.Session;
          const email   = (session.metadata?.email ?? session.customer_email) as string;
          const plan    = (session.metadata?.plan ?? "pro") as "pro" | "enterprise";
          const subId   = session.subscription as string;
          if (email && subId) {
            const stripeSub = await stripe.subscriptions.retrieve(subId);
            storage.upsertSubscription({
              email,
              stripeCustomerId:     session.customer as string,
              stripeSubscriptionId: subId,
              stripePriceId:        stripeSub.items.data[0]?.price?.id ?? "",
              plan, status: "active",
              currentPeriodEnd:  subscriptionPeriodEnd(stripeSub),
              cancelAtPeriodEnd: stripeSub.cancel_at_period_end ? 1 : 0,
            });
            // Also update users.plan
            const user = storage.getUserByEmail(email);
            if (user) storage.updateUserPlan(user.id, plan);
            console.log(`[Stripe] Activated ${plan} for ${email}`);
          }
          break;
        }
        case "customer.subscription.updated": {
          const sub = event.data.object as Stripe.Subscription;
          const priceId = sub.items.data[0]?.price?.id ?? "";
          const plan = planFromPriceId(priceId);
          const status = sub.status === "active" ? "active" : sub.status as any;
          const updated = storage.updateSubscriptionByStripeId(sub.id, {
            plan,
            status,
            currentPeriodEnd: subscriptionPeriodEnd(sub),
            cancelAtPeriodEnd: sub.cancel_at_period_end ? 1 : 0,
            stripePriceId: priceId,
          });
          // Keep users.plan in sync so anything that reads it directly
          // (rather than the subscriptions table) doesn't show stale data.
          if (updated?.email) {
            const user = storage.getUserByEmail(updated.email);
            if (user) storage.updateUserPlan(user.id, status === "active" ? plan : "free");
          }
          break;
        }
        case "customer.subscription.deleted": {
          const sub = event.data.object as Stripe.Subscription;
          const updated = storage.updateSubscriptionByStripeId(sub.id, { plan: "free", status: "canceled", cancelAtPeriodEnd: 0 });
          if (updated?.email) {
            const user = storage.getUserByEmail(updated.email);
            if (user) storage.updateUserPlan(user.id, "free");
          }
          break;
        }
        case "invoice.payment_failed": {
          const invoice = event.data.object as Stripe.Invoice;
          const subId = (invoice as any).subscription as string | undefined;
          if (subId) storage.updateSubscriptionByStripeId(subId, { status: "past_due" });
          break;
        }
        case "customer.subscription.trial_will_end": {
          const sub = event.data.object as Stripe.Subscription;
          console.log(`[Stripe] Trial ending for subscription ${sub.id}`);
          break;
        }
        default:
          break;
      }
    } catch (err: any) {
      console.error("Webhook handler error:", err.message);
    }

    res.json({ received: true });
  });


  // ── Fleet API ─────────────────────────────────────────────────────────────────
  app.get("/api/fleet", requireAuth, async (req: Request, res: Response) => {
    try {
      const { fleetStorage } = await import("./storage");
      res.json(fleetStorage.getFleet(req.session.userId!));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/fleet", requireAuth, async (req: Request, res: Response) => {
    try {
      const { fleetStorage } = await import("./storage");
      const { tailNumber, aircraftType, year, notes, status } = req.body as any;
      if (!tailNumber || !aircraftType) return res.status(400).json({ error: "tailNumber and aircraftType are required" });
      const ac = fleetStorage.addAircraft(req.session.userId!, { tailNumber, aircraftType, year, notes, status: status || "airworthy" });
      res.json(ac);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.patch("/api/fleet/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const { fleetStorage } = await import("./storage");
      const ac = fleetStorage.updateAircraft(Number(req.params.id), req.session.userId!, req.body);
      if (!ac) return res.status(404).json({ error: "Not found" });
      res.json(ac);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.delete("/api/fleet/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const { fleetStorage } = await import("./storage");
      fleetStorage.deleteAircraft(Number(req.params.id), req.session.userId!);
      res.json({ success: true });
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Collaboration Chat ────────────────────────────────────────────────────────
  app.get("/api/chat", requireAuth, async (req: Request, res: Response) => {
    try {
      const { chatStorage } = await import("./storage");
      const room = String(req.query.room || "general");
      const after = req.query.after ? Number(req.query.after) : 0;
      if (!room.trim()) return res.status(400).json({ error: "room is required" });
      res.json(chatStorage.getMessages(room, after));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/chat", requireAuth, async (req: Request, res: Response) => {
    try {
      const { chatStorage } = await import("./storage");
      const { room, content } = req.body as { room?: string; content?: string };
      if (!room?.trim() || !content?.trim()) return res.status(400).json({ error: "room and content are required" });
      if (content.length > 2000) return res.status(400).json({ error: "Message too long" });
      const user = req.user as any;
      const msg = chatStorage.addMessage({
        room: room.trim(),
        userId: req.session.userId!,
        userName: user.name || user.email,
        content: content.trim(),
      });
      res.json(msg);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Discussion Notes ──────────────────────────────────────────────────────────
  app.get("/api/discussion/:troubleshootId", requireAuth, async (req: Request, res: Response) => {
    try {
      const { discussionStorage } = await import("./storage");
      res.json(discussionStorage.getNotes(Number(req.params.troubleshootId)));
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  app.post("/api/discussion", requireAuth, async (req: Request, res: Response) => {
    try {
      const { discussionStorage } = await import("./storage");
      const { troubleshootId, content, type } = req.body as any;
      if (!content) return res.status(400).json({ error: "content is required" });
      const note = discussionStorage.addNote({ troubleshootId: troubleshootId || null, userId: req.session.userId, content, type: type || "note" });
      res.json(note);
    } catch (e: any) { res.status(500).json({ error: e.message }); }
  });

  // ── Logbook PATCH (autosave, user-scoped, whitelisted fields) ─────────────────
  app.patch("/api/logbook/:id", requireAuth, (req: Request, res: Response) => {
    const fields = { ...req.body };
    delete fields.id;
    delete fields.userId;
    const updated = storage.updateLogbookEntry(Number(req.params.id), req.session.userId!, fields);
    if (!updated) return res.status(404).json({ error: "Entry not found" });
    res.json(updated);
  });

  return httpServer;
}
