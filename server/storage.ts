import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, desc, and, gt } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import {
  users, aircraftSessions, diagnosticLogs, troubleshootSessions, logbookEntries, subscriptions,
  aircraft, discussionNotes, chatMessages,
  type User, type InsertUser, type AircraftSession, type DiagnosticLog,
  type TroubleshootSession, type InsertTroubleshoot,
  type LogbookEntry, type InsertLogbook,
  type Subscription, type Aircraft, type InsertAircraft, type DiscussionNote, type ChatMessage,
} from "@shared/schema";
import { normalizeCaseNumber } from "@shared/caseNumbers";
import { allocateCaseNumber, backfillMissingCaseNumbers } from "./caseNumbers";
import { resolveSqlitePath } from "./db-path";

const sqlite = new Database(resolveSqlitePath());
export const db = drizzle(sqlite);

// Initialize tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT,
    plan TEXT NOT NULL DEFAULT 'free',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS aircraft_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    aircraft_type TEXT NOT NULL,
    tail_number TEXT NOT NULL,
    start_time TEXT NOT NULL,
    duration REAL,
    altitude REAL,
    status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE TABLE IF NOT EXISTS diagnostic_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    system TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info',
    message TEXT NOT NULL,
    timestamp TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS troubleshoot_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tail_number TEXT NOT NULL,
    aircraft_type TEXT NOT NULL,
    symptom TEXT NOT NULL,
    system TEXT NOT NULL,
    diagnosis TEXT NOT NULL,
    resolution TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info',
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    resolved_at TEXT
  );
  CREATE TABLE IF NOT EXISTS logbook_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL DEFAULT 1,
    tail_number TEXT NOT NULL,
    aircraft_type TEXT NOT NULL,
    date TEXT NOT NULL,
    entry_type TEXT NOT NULL,
    system TEXT NOT NULL,
    work_performed TEXT NOT NULL,
    parts_used TEXT,
    labor_hours REAL NOT NULL DEFAULT 0,
    mechanic_name TEXT NOT NULL,
    mechanic_cert TEXT,
    airframe_time REAL,
    ad_compliance TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    stripe_price_id TEXT,
    plan TEXT NOT NULL DEFAULT 'free',
    status TEXT NOT NULL DEFAULT 'inactive',
    current_period_end TEXT,
    cancel_at_period_end INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Safe migration: add password_hash column if it doesn't exist yet
try {
  sqlite.exec(`ALTER TABLE users ADD COLUMN password_hash TEXT`);
} catch (_e) {
  // Column already exists — ignore
}

// Safe migration: add user_id column to logbook_entries if it doesn't exist yet
try {
  sqlite.exec(`ALTER TABLE logbook_entries ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1`);
} catch (_e) {
  // Column already exists — ignore
}

try { sqlite.exec(`ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'`); } catch (_) {}
try { sqlite.exec(`ALTER TABLE users ADD COLUMN access_status TEXT NOT NULL DEFAULT 'active'`); } catch (_) {}

// ── v2 tables + column migrations (must run before any drizzle SELECT) ─────
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS aircraft (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    tail_number TEXT NOT NULL,
    aircraft_type TEXT NOT NULL,
    year TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'airworthy',
    last_serviced_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    user_name TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS discussion_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    troubleshoot_id INTEGER,
    user_id INTEGER,
    content TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'note',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

const logbookMigrations = [
  "ALTER TABLE logbook_entries ADD COLUMN aircraft_id INTEGER",
  "ALTER TABLE logbook_entries ADD COLUMN tab TEXT DEFAULT 'airframe'",
  "ALTER TABLE logbook_entries ADD COLUMN title TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN hobbs_time TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN steps_json TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN parts_installed_json TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN parts_removed_json TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN additional_work TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN ref_data TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN mech_cert_number TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN mech_cert_type TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN signed_at TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN signature_data TEXT",
  "ALTER TABLE logbook_entries ADD COLUMN status TEXT DEFAULT 'draft'",
];
for (const sql of logbookMigrations) {
  try { sqlite.exec(sql); } catch (_) {}
}
try { sqlite.exec("ALTER TABLE troubleshoot_sessions ADD COLUMN user_id INTEGER"); } catch (_) {}
try { sqlite.exec("ALTER TABLE troubleshoot_sessions ADD COLUMN aircraft_id INTEGER"); } catch (_) {}
try { sqlite.exec("ALTER TABLE troubleshoot_sessions ADD COLUMN case_number TEXT"); } catch (_) {}
try { sqlite.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_troubleshoot_case_number ON troubleshoot_sessions(case_number)"); } catch (_) {}

// Backfill case numbers for sessions created before SK case tracking
backfillMissingCaseNumbers(
  sqlite,
  db.select({
    id: troubleshootSessions.id,
    createdAt: troubleshootSessions.createdAt,
    caseNumber: troubleshootSessions.caseNumber,
  }).from(troubleshootSessions).all(),
);

// Seed demo user
const existing = db.select().from(users).all();
let demoUserId = 1;
if (existing.length === 0) {
  const demoPassword = process.env.DEMO_USER_PASSWORD ?? "DemoPass123!";
  const demoUser = db.insert(users).values({
    email: "demo@jp3aviation.com",
    name: "Demo Pilot",
    plan: "pro",
    passwordHash: bcrypt.hashSync(demoPassword, 12),
  }).returning().get();
  demoUserId = demoUser.id;
} else {
  demoUserId = existing[0].id;
  // Ensure legacy demo rows without a password can still log in in dev
  const demo = db.select().from(users).where(eq(users.email, "demo@jp3aviation.com")).get();
  if (demo && !demo.passwordHash) {
    const demoPassword = process.env.DEMO_USER_PASSWORD ?? "DemoPass123!";
    db.update(users).set({ passwordHash: bcrypt.hashSync(demoPassword, 12) })
      .where(eq(users.id, demo.id)).run();
  }
}

// Seed demo logbook entries
const existingLogbook = db.select().from(logbookEntries).all();
if (existingLogbook.length === 0) {
  db.insert(logbookEntries).values([
    {
      userId: demoUserId,
      tailNumber: "N12345",
      aircraftType: "Cessna 172S",
      date: "2026-06-10",
      entryType: "inspection",
      system: "ATA 72 — Engine",
      workPerformed: "Performed 100-hour inspection per Lycoming O-360 maintenance manual. Checked compression on all cylinders: #1=78/80, #2=76/80, #3=75/80, #4=77/80. Changed engine oil and filter. Inspected spark plugs, cleaned and gapped. Checked ignition timing.",
      partsUsed: "Oil filter AC-PH43, Aeroshell W100 6qt, Champion RHB32E spark plugs x8",
      laborHours: 4.5,
      mechanicName: "J. Palmas",
      mechanicCert: "A&P-123456",
      airframeTime: 1350,
      notes: "All systems within limits. Next 100-hr due at 1450 TT.",
    },
    {
      userId: demoUserId,
      tailNumber: "N12345",
      aircraftType: "Cessna 172S",
      date: "2026-05-22",
      entryType: "repair",
      system: "fuel",
      workPerformed: "Replaced fuel cap o-ring seals on both main tanks. Caps were showing wear and slight fuel seepage noted during preflight. Fuel system tested for leaks — none found. Fuel vents cleared and verified operational.",
      partsUsed: "Fuel cap o-ring kit P/N S1840-2, 2 ea.",
      laborHours: 1.0,
      mechanicName: "J. Palmas",
      mechanicCert: "A&P-123456",
      airframeTime: 1347,
    },
    {
      userId: demoUserId,
      tailNumber: "N12345",
      aircraftType: "Cessna 172S",
      date: "2026-04-14",
      entryType: "maintenance",
      system: "avionics",
      workPerformed: "Updated Garmin GTN 650 GPS database to current cycle. Verified COM/NAV radio operation. Transponder biennial check performed — Mode C altitude encoding verified within tolerance. ADS-B OUT signal confirmed.",
      partsUsed: "Garmin Database Card updated (cycle 2604)",
      laborHours: 2.0,
      mechanicName: "J. Palmas",
      mechanicCert: "A&P-123456",
      airframeTime: 1330,
      adCompliance: "AD 2020-23-02",
    },
  ]).run();

  // Seed a troubleshoot session (scoped to demo user)
  const seedYear = new Date().getFullYear();
  db.insert(troubleshootSessions).values({
    userId: demoUserId,
    caseNumber: allocateCaseNumber(sqlite, seedYear),
    tailNumber: "N12345",
    aircraftType: "Cessna 172S",
    symptom: "Engine running rough at cruise power with slight fuel smell in cockpit",
    system: "fuel",
    diagnosis: "Carburetor icing or enriched mixture causing rough running. Fuel smell suggests possible fuel cap seal leak allowing fuel vapor into airstream and cockpit.",
    resolution: JSON.stringify([
      "Apply full carburetor heat immediately and monitor RPM for carb ice recovery",
      "Enrich mixture slightly and check for smooth operation",
      "Inspect fuel caps for proper seating — verify o-ring seal integrity",
      "Check fuel vent lines for blockage causing pressure differential",
      "If fuel smell persists after cap inspection, land as soon as practicable",
      "Have A&P inspect carburetor heat box for cracks before next flight",
    ]),
    severity: "warning",
    status: "resolved",
    resolvedAt: "2026-05-22",
  }).run();
}

export interface IStorage {
  // Auth & users
  getUserByEmail(email: string): User | undefined;
  createUserWithPassword(email: string, name: string, password: string): User;
  verifyPassword(email: string, password: string): User | null;
  updatePassword(userId: number, newPassword: string): void;
  createPasswordResetToken(email: string): string | null;
  resetPasswordWithToken(email: string, token: string, newPassword: string): boolean;
  updateUserPlan(userId: number, plan: string): User | undefined;
  updateUserAccess(userId: number, fields: { plan?: string; accessStatus?: string; role?: string }): User | undefined;
  listUsersForAdmin(): Array<User & { subscriptionStatus?: string | null }>;
  getAdminStats(): { totalUsers: number; activeUsers: number; suspendedUsers: number; proUsers: number; enterpriseUsers: number };
  ensureAdminAccount(email: string, password: string, name?: string): User;
  getUser(id: number): User | undefined;
  createUser(data: InsertUser): User;
  // Sessions
  getSessions(): AircraftSession[];
  getLogs(sessionId: number): DiagnosticLog[];
  getStats(): { totalFlights: number; totalHours: number; frameChanges: number; activeUsers: number };
  // Troubleshooter
  getTroubleshootSessions(userId: number): TroubleshootSession[];
  getTroubleshootSession(id: number, userId?: number): TroubleshootSession | undefined;
  getTroubleshootSessionByCaseNumber(caseNumber: string, userId?: number): TroubleshootSession | undefined;
  createTroubleshootSession(data: InsertTroubleshoot & { userId: number }): TroubleshootSession;
  resolveTroubleshootSession(id: number, userId: number): TroubleshootSession | undefined;
  // Logbook
  getLogbookEntries(userId: number): LogbookEntry[];
  getLogbookEntriesByAircraft(userId: number, aircraftId: number): LogbookEntry[];
  getLogbookEntry(id: number): LogbookEntry | undefined;
  getLogbookEntryById(id: number, userId: number): LogbookEntry | undefined;
  createLogbookEntry(data: InsertLogbook & { userId: number }): LogbookEntry;
  createDraftLogbookEntry(data: { userId: number; tailNumber: string; aircraftType: string; aircraftId?: number | null; tab?: string; entryType?: string; title?: string; mechanicName?: string }): LogbookEntry;
  updateLogbookEntry(id: number, userId: number, fields: Record<string, any>): LogbookEntry | undefined;
  deleteLogbookEntry(id: number, userId: number): void;
  // Subscriptions
  getSubscriptionByEmail(email: string): Subscription | undefined;
  upsertSubscription(data: Partial<Subscription> & { email: string }): Subscription;
  updateSubscriptionByStripeId(stripeSubId: string, data: Partial<Subscription>): Subscription | undefined;
  updateSubscriptionByCustomerId(stripeCustomerId: string, data: Partial<Subscription>): Subscription | undefined;
}

export const storage: IStorage = {
  // ── Auth ─────────────────────────────────────────────────────────────────
  getUserByEmail(email: string) {
    return db.select().from(users).where(eq(users.email, email.toLowerCase())).get();
  },
  createUserWithPassword(email: string, name: string, password: string) {
    const passwordHash = bcrypt.hashSync(password, 12);
    return db.insert(users).values({ email: email.toLowerCase(), name, passwordHash, plan: "free" }).returning().get();
  },
  verifyPassword(email: string, password: string) {
    const user = db.select().from(users).where(eq(users.email, email.toLowerCase().trim())).get();
    if (!user || !user.passwordHash) return null;
    if (!bcrypt.compareSync(password, user.passwordHash)) return null;
    if (user.accessStatus === "suspended" && user.role !== "admin") return null;
    return user;
  },
  updatePassword(userId: number, newPassword: string) {
    const passwordHash = bcrypt.hashSync(newPassword, 12);
    db.update(users).set({ passwordHash }).where(eq(users.id, userId)).run();
  },
  createPasswordResetToken(email: string) {
    const user = this.getUserByEmail(email);
    if (!user || !user.passwordHash) return null;
    const token = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    sqlite.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(user.id);
    sqlite.prepare(
      "INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)"
    ).run(user.id, tokenHash, expiresAt);
    return token;
  },
  resetPasswordWithToken(email: string, token: string, newPassword: string) {
    const user = this.getUserByEmail(email);
    if (!user) return false;
    const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
    const row = sqlite.prepare(
      "SELECT id, expires_at FROM password_reset_tokens WHERE user_id = ? AND token_hash = ?"
    ).get(user.id, tokenHash) as { id: number; expires_at: string } | undefined;
    if (!row) return false;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      sqlite.prepare("DELETE FROM password_reset_tokens WHERE id = ?").run(row.id);
      return false;
    }
    this.updatePassword(user.id, newPassword);
    sqlite.prepare("DELETE FROM password_reset_tokens WHERE user_id = ?").run(user.id);
    return true;
  },
  updateUserPlan(userId: number, plan: string) {
    db.update(users).set({ plan }).where(eq(users.id, userId)).run();
    return db.select().from(users).where(eq(users.id, userId)).get();
  },
  updateUserAccess(userId: number, fields: { plan?: string; accessStatus?: string; role?: string }) {
    const allowed: Record<string, string> = {};
    if (fields.plan && ["free", "pro", "enterprise"].includes(fields.plan)) allowed.plan = fields.plan;
    if (fields.accessStatus && ["active", "suspended"].includes(fields.accessStatus)) allowed.accessStatus = fields.accessStatus;
    if (fields.role && ["user", "admin"].includes(fields.role)) allowed.role = fields.role;
    if (Object.keys(allowed).length === 0) return this.getUser(userId);
    db.update(users).set(allowed).where(eq(users.id, userId)).run();
    return this.getUser(userId);
  },
  listUsersForAdmin() {
    const all = db.select().from(users).orderBy(desc(users.id)).all();
    return all.map(u => {
      const sub = db.select().from(subscriptions).where(eq(subscriptions.email, u.email)).get();
      return { ...u, subscriptionStatus: sub?.status ?? null };
    });
  },
  getAdminStats() {
    const all = db.select().from(users).all();
    return {
      totalUsers: all.length,
      activeUsers: all.filter(u => (u.accessStatus ?? "active") === "active").length,
      suspendedUsers: all.filter(u => u.accessStatus === "suspended").length,
      proUsers: all.filter(u => u.plan === "pro").length,
      enterpriseUsers: all.filter(u => u.plan === "enterprise").length,
    };
  },
  ensureAdminAccount(email: string, password: string, name = "Administrator") {
    const norm = email.toLowerCase().trim();
    const existing = this.getUserByEmail(norm);
    if (existing) {
      db.update(users).set({
        role: "admin",
        accessStatus: "active",
        plan: "enterprise",
        passwordHash: bcrypt.hashSync(password, 12),
      }).where(eq(users.id, existing.id)).run();
      return this.getUser(existing.id)!;
    }
    return db.insert(users).values({
      email: norm,
      name,
      passwordHash: bcrypt.hashSync(password, 12),
      plan: "enterprise",
      role: "admin",
      accessStatus: "active",
    }).returning().get();
  },
  getUser(id: number) {
    return db.select().from(users).where(eq(users.id, id)).get();
  },
  createUser(data: InsertUser) {
    return db.insert(users).values(data).returning().get();
  },
  getSessions() {
    return db.select().from(aircraftSessions).all();
  },
  getLogs(sessionId: number) {
    return db.select().from(diagnosticLogs).where(eq(diagnosticLogs.sessionId, sessionId)).all();
  },
  getStats() {
    const sessions = db.select().from(aircraftSessions).all();
    const totalHours = sessions.reduce((sum, s) => sum + (s.duration || 0), 0);
    return {
      totalFlights: sessions.length + 140,
      totalHours: Math.round(totalHours + 210.4),
      frameChanges: 10,
      activeUsers: db.select().from(users).all().length + 24,
    };
  },
  // Troubleshooter
  getTroubleshootSessions(userId: number) {
    return db.select().from(troubleshootSessions)
      .where(eq(troubleshootSessions.userId, userId))
      .orderBy(desc(troubleshootSessions.id)).all();
  },
  getTroubleshootSession(id: number, userId?: number) {
    const row = db.select().from(troubleshootSessions).where(eq(troubleshootSessions.id, id)).get();
    if (!row) return undefined;
    if (userId != null && (row.userId == null || row.userId !== userId)) return undefined;
    return row;
  },
  getTroubleshootSessionByCaseNumber(caseNumber: string, userId?: number) {
    const normalized = normalizeCaseNumber(caseNumber);
    if (!normalized) return undefined;
    const row = db.select().from(troubleshootSessions)
      .where(eq(troubleshootSessions.caseNumber, normalized)).get();
    if (!row) return undefined;
    if (userId != null && (row.userId == null || row.userId !== userId)) return undefined;
    return row;
  },
  createTroubleshootSession(data: InsertTroubleshoot & { userId: number }) {
    const caseNumber = allocateCaseNumber(sqlite);
    return db.insert(troubleshootSessions).values({ ...data, caseNumber }).returning().get();
  },
  resolveTroubleshootSession(id: number, userId: number) {
    const existing = this.getTroubleshootSession(id, userId);
    if (!existing) return undefined;
    db.update(troubleshootSessions)
      .set({ status: "resolved", resolvedAt: new Date().toISOString().split("T")[0] })
      .where(and(eq(troubleshootSessions.id, id), eq(troubleshootSessions.userId, userId)))
      .run();
    return this.getTroubleshootSession(id, userId);
  },
  // Logbook
  getLogbookEntries(userId: number) {
    return db.select().from(logbookEntries)
      .where(eq(logbookEntries.userId, userId))
      .orderBy(desc(logbookEntries.id)).all();
  },
  getLogbookEntriesByAircraft(userId: number, aircraftId: number) {
    return db.select().from(logbookEntries)
      .where(and(eq(logbookEntries.userId, userId), eq(logbookEntries.aircraftId, aircraftId)))
      .orderBy(desc(logbookEntries.id)).all();
  },
  getLogbookEntry(id: number) {
    return db.select().from(logbookEntries).where(eq(logbookEntries.id, id)).get();
  },
  getLogbookEntryById(id: number, userId: number) {
    return db.select().from(logbookEntries)
      .where(and(eq(logbookEntries.id, id), eq(logbookEntries.userId, userId))).get();
  },
  createLogbookEntry(data: InsertLogbook & { userId: number }) {
    return db.insert(logbookEntries).values(data).returning().get();
  },
  createDraftLogbookEntry(data: { userId: number; tailNumber: string; aircraftType: string; aircraftId?: number | null; tab?: string; entryType?: string; title?: string; mechanicName?: string }) {
    const today = new Date().toISOString().split("T")[0];
    const tab = data.tab ?? "airframe";
    return db.insert(logbookEntries).values({
      userId: data.userId,
      tailNumber: data.tailNumber || "",
      aircraftType: data.aircraftType || "",
      aircraftId: data.aircraftId ?? null,
      tab,
      title: data.title ?? null,
      date: today,
      entryType: data.entryType ?? "maintenance",
      system: tab === "engine" ? "ATA 72 — Engine" : tab === "propeller" ? "ATA 61 — Propellers" : "ATA 20 — Standard Practices — Airframe",
      workPerformed: "",
      mechanicName: data.mechanicName ?? "",
      status: "draft",
    }).returning().get();
  },
  updateLogbookEntry(id: number, userId: number, fields: Record<string, any>) {
    const allowed: Record<string, any> = {};
    const cols = new Set([
      "tailNumber", "aircraftType", "aircraftId", "tab", "title", "date", "entryType",
      "system", "workPerformed", "partsUsed", "laborHours", "mechanicName", "mechanicCert",
      "airframeTime", "adCompliance", "notes", "hobbsTime", "stepsJson", "partsInstalledJson",
      "partsRemovedJson", "additionalWork", "refData", "mechCertNumber", "mechCertType",
      "signedAt", "signatureData", "status",
    ]);
    for (const [k, v] of Object.entries(fields)) if (cols.has(k)) allowed[k] = v;
    if (Object.keys(allowed).length === 0) return this.getLogbookEntryById(id, userId);
    db.update(logbookEntries).set(allowed)
      .where(and(eq(logbookEntries.id, id), eq(logbookEntries.userId, userId))).run();
    return this.getLogbookEntryById(id, userId);
  },
  deleteLogbookEntry(id: number, userId: number) {
    db.delete(logbookEntries)
      .where(and(eq(logbookEntries.id, id), eq(logbookEntries.userId, userId)))
      .run();
  },

  // ── Subscriptions ──────────────────────────────────────────────────
  getSubscriptionByEmail(email: string) {
    return db.select().from(subscriptions).where(eq(subscriptions.email, email)).get();
  },
  upsertSubscription(data: Partial<Subscription> & { email: string }) {
    const now = new Date().toISOString();
    const existing = db.select().from(subscriptions).where(eq(subscriptions.email, data.email)).get();
    if (existing) {
      db.update(subscriptions)
        .set({ ...data, updatedAt: now })
        .where(eq(subscriptions.email, data.email))
        .run();
      return db.select().from(subscriptions).where(eq(subscriptions.email, data.email)).get()!;
    }
    const { email, plan, status, ...rest } = data;
    return db.insert(subscriptions)
      .values({
        email,
        plan: plan ?? "free",
        status: status ?? "inactive",
        ...rest,
        updatedAt: now,
        createdAt: now,
      })
      .returning().get();
  },
  updateSubscriptionByStripeId(stripeSubId: string, data: Partial<Subscription>) {
    const now = new Date().toISOString();
    db.update(subscriptions)
      .set({ ...data, updatedAt: now })
      .where(eq(subscriptions.stripeSubscriptionId, stripeSubId))
      .run();
    return db.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, stripeSubId)).get();
  },
  updateSubscriptionByCustomerId(stripeCustomerId: string, data: Partial<Subscription>) {
    const now = new Date().toISOString();
    db.update(subscriptions)
      .set({ ...data, updatedAt: now })
      .where(eq(subscriptions.stripeCustomerId, stripeCustomerId))
      .run();
    return db.select().from(subscriptions).where(eq(subscriptions.stripeCustomerId, stripeCustomerId)).get();
  },
};

// Bootstrap admin from environment (after storage is defined)
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD;
if (adminEmail && adminPassword && adminPassword.length >= 8) {
  storage.ensureAdminAccount(adminEmail, adminPassword, process.env.ADMIN_NAME ?? "Administrator");
  console.log(`[auth] Admin account ready: ${adminEmail}`);
} else if (process.env.NODE_ENV === "development") {
  console.log("[auth] Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ chars) to enable admin login at /#/admin");
}

// ── Fleet Storage Methods ─────────────────────────────────────────────────────
export const fleetStorage = {
  getFleet(userId: number): Aircraft[] {
    return (db as any).select().from(aircraft).where(eq(aircraft.userId, userId)).all();
  },
  addAircraft(userId: number, data: Omit<InsertAircraft, "userId">): Aircraft {
    return (db as any).insert(aircraft).values({ ...data, userId }).returning().get();
  },
  updateAircraft(id: number, userId: number, data: Partial<InsertAircraft>): Aircraft | undefined {
    (db as any).update(aircraft).set(data).where(and(eq(aircraft.id, id), eq(aircraft.userId, userId))).run();
    return (db as any).select().from(aircraft).where(eq(aircraft.id, id)).get();
  },
  deleteAircraft(id: number, userId: number): void {
    (db as any).delete(aircraft).where(and(eq(aircraft.id, id), eq(aircraft.userId, userId))).run();
  },
};

// ── Discussion Notes ──────────────────────────────────────────────────────────
export const discussionStorage = {
  getNotes(troubleshootId: number): DiscussionNote[] {
    return (db as any).select().from(discussionNotes).where(eq(discussionNotes.troubleshootId, troubleshootId)).all();
  },
  addNote(data: { troubleshootId?: number; userId?: number; content: string; type?: string }): DiscussionNote {
    return (db as any).insert(discussionNotes).values(data).returning().get();
  },
};

// ── Collaboration Chat ────────────────────────────────────────────────────────
export const chatStorage = {
  getMessages(room: string, afterId = 0, limit = 100): ChatMessage[] {
    if (afterId > 0) {
      return (db as any).select().from(chatMessages)
        .where(and(eq(chatMessages.room, room), gt(chatMessages.id, afterId)))
        .orderBy(chatMessages.id).limit(limit).all();
    }
    return (db as any).select().from(chatMessages)
      .where(eq(chatMessages.room, room))
      .orderBy(desc(chatMessages.id)).limit(limit).all().reverse();
  },
  addMessage(data: { room: string; userId: number; userName: string; content: string }): ChatMessage {
    return (db as any).insert(chatMessages).values(data).returning().get();
  },
};
