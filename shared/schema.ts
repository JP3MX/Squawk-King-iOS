import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),          // null for demo/legacy rows
  plan: text("plan").notNull().default("free"), // free | pro | enterprise
  role: text("role").notNull().default("user"), // user | admin
  accessStatus: text("access_status").notNull().default("active"), // active | suspended
  createdAt: text("created_at").notNull().default(new Date().toISOString()),
});

export const aircraftSessions = sqliteTable("aircraft_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull(),
  aircraftType: text("aircraft_type").notNull(),
  tailNumber: text("tail_number").notNull(),
  startTime: text("start_time").notNull(),
  duration: real("duration"), // hours
  altitude: real("altitude"),
  status: text("status").notNull().default("active"), // active | completed
});

export const diagnosticLogs = sqliteTable("diagnostic_logs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sessionId: integer("session_id").notNull(),
  system: text("system").notNull(), // ATA ## — Title (e.g. ATA 74 — Ignition)
  severity: text("severity").notNull().default("info"), // info | warning | critical
  message: text("message").notNull(),
  timestamp: text("timestamp").notNull().default(new Date().toISOString()),
});

// ── NEW: Troubleshoot Sessions ──────────────────────────────────────
export const troubleshootSessions = sqliteTable("troubleshoot_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  caseNumber: text("case_number").unique(), // SK2026-0001 — year + auto sequence
  tailNumber: text("tail_number").notNull(),
  aircraftType: text("aircraft_type").notNull(),
  symptom: text("symptom").notNull(),
  system: text("system").notNull(),         // ATA chapter label (e.g. ATA 74 — Ignition)
  diagnosis: text("diagnosis").notNull(),   // root cause summary
  resolution: text("resolution").notNull(), // JSON array of steps / session log
  severity: text("severity").notNull().default("info"), // info | warning | critical
  status: text("status").notNull().default("open"),     // open | resolved
  userId: integer("user_id"),                // FK to users.id — owner of session
  aircraftId: integer("aircraft_id"),        // optional FK to aircraft.id
  createdAt: text("created_at").notNull().default(new Date().toISOString()),
  resolvedAt: text("resolved_at"),
});

// ── NEW: FAA Logbook Entries ────────────────────────────────────────
export const logbookEntries = sqliteTable("logbook_entries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  userId: integer("user_id").notNull().default(1), // FK to users.id
  tailNumber: text("tail_number").notNull(),
  aircraftType: text("aircraft_type").notNull(),
  date: text("date").notNull(),            // YYYY-MM-DD
  entryType: text("entry_type").notNull(), // maintenance | inspection | repair | overhaul
  system: text("system").notNull(),        // ATA chapter label or legacy category
  workPerformed: text("work_performed").notNull(),
  partsUsed: text("parts_used"),           // free text
  laborHours: real("labor_hours").notNull().default(0),
  mechanicName: text("mechanic_name").notNull(),
  mechanicCert: text("mechanic_cert"),     // certificate #
  airframeTime: real("airframe_time"),     // total time at entry
  adCompliance: text("ad_compliance"),     // AD number if applicable
  notes: text("notes"),
  // ── v2 fields ──
  aircraftId: integer("aircraft_id"),
  tab: text("tab").default("airframe"),         // airframe | engine | propeller
  title: text("title"),
  hobbsTime: text("hobbs_time"),
  stepsJson: text("steps_json"),                // JSON array of step strings
  partsInstalledJson: text("parts_installed_json"), // JSON array of part objects
  partsRemovedJson: text("parts_removed_json"),     // JSON array of part objects
  additionalWork: text("additional_work"),
  refData: text("ref_data"),                    // JSON of reference/compliance fields
  mechCertNumber: text("mech_cert_number"),
  mechCertType: text("mech_cert_type"),         // A&P | IA | Repairman
  signedAt: text("signed_at"),
  signatureData: text("signature_data"),
  status: text("status").default("draft"),      // draft | complete | signed
  createdAt: text("created_at").notNull().default(new Date().toISOString()),
});

// ── Stripe Subscriptions ────────────────────────────────────────────
export const subscriptions = sqliteTable("subscriptions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripePriceId: text("stripe_price_id"),
  plan: text("plan").notNull().default("free"),          // free | pro | enterprise
  status: text("status").notNull().default("inactive"),  // active | inactive | canceled | past_due
  currentPeriodEnd: text("current_period_end"),
  cancelAtPeriodEnd: integer("cancel_at_period_end").default(0), // 0 | 1
  createdAt: text("created_at").notNull().default(new Date().toISOString()),
  updatedAt: text("updated_at").notNull().default(new Date().toISOString()),
});


// ── Aircraft Fleet (per-user) ──────────────────────────────────────
export const aircraft = sqliteTable("aircraft", {
  id:           integer("id").primaryKey({ autoIncrement: true }),
  userId:       integer("user_id").notNull(),
  tailNumber:   text("tail_number").notNull(),
  aircraftType: text("aircraft_type").notNull(),
  year:         text("year"),
  notes:        text("notes"),
  status:       text("status").notNull().default("airworthy"), // airworthy | needs_attention | grounded
  lastServicedAt: text("last_serviced_at"),
  createdAt:    text("created_at").notNull().default(new Date().toISOString()),
});

// ── Collaboration Chat ─────────────────────────────────────────────
export const chatMessages = sqliteTable("chat_messages", {
  id:        integer("id").primaryKey({ autoIncrement: true }),
  room:      text("room").notNull(),
  userId:    integer("user_id").notNull(),
  userName:  text("user_name").notNull(),
  content:   text("content").notNull(),
  createdAt: text("created_at").notNull().default(new Date().toISOString()),
});

// ── Discussion / Peer Notes ────────────────────────────────────────
export const discussionNotes = sqliteTable("discussion_notes", {
  id:             integer("id").primaryKey({ autoIncrement: true }),
  troubleshootId: integer("troubleshoot_id"),
  userId:         integer("user_id"),
  content:        text("content").notNull(),
  type:           text("type").notNull().default("note"), // note | ai_response
  createdAt:      text("created_at").notNull().default(new Date().toISOString()),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({ id: true, createdAt: true });
export const insertSessionSchema = createInsertSchema(aircraftSessions).omit({ id: true });
export const insertLogSchema = createInsertSchema(diagnosticLogs).omit({ id: true });
export const insertTroubleshootSchema = createInsertSchema(troubleshootSessions).omit({
  id: true,
  createdAt: true,
  caseNumber: true,
});
export const insertLogbookSchema = createInsertSchema(logbookEntries).omit({ id: true, createdAt: true, userId: true });
export const insertSubscriptionSchema = createInsertSchema(subscriptions).omit({ id: true, createdAt: true, updatedAt: true });

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type AircraftSession = typeof aircraftSessions.$inferSelect;
export type DiagnosticLog = typeof diagnosticLogs.$inferSelect;
export type TroubleshootSession = typeof troubleshootSessions.$inferSelect;
export type InsertTroubleshoot = z.infer<typeof insertTroubleshootSchema>;
export type LogbookEntry = typeof logbookEntries.$inferSelect;
export type InsertLogbook = z.infer<typeof insertLogbookSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;

export const insertAircraftSchema = createInsertSchema(aircraft).omit({ id: true, createdAt: true });
export const insertDiscussionSchema = createInsertSchema(discussionNotes).omit({ id: true, createdAt: true });
export type Aircraft = typeof aircraft.$inferSelect;
export type InsertAircraft = z.infer<typeof insertAircraftSchema>;
export type DiscussionNote = typeof discussionNotes.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;

