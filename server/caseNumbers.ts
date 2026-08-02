import type Database from "better-sqlite3";
import { formatCaseNumber } from "@shared/caseNumbers";

/** Allocate the next Squawk King case number for the given calendar year. */
export function allocateCaseNumber(db: Database.Database, year = new Date().getFullYear()): string {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sk_case_counters (
      year INTEGER PRIMARY KEY,
      last_seq INTEGER NOT NULL DEFAULT 0
    );
  `);

  const bump = db.prepare(`
    INSERT INTO sk_case_counters (year, last_seq) VALUES (?, 1)
    ON CONFLICT(year) DO UPDATE SET last_seq = last_seq + 1
    RETURNING last_seq
  `).get(year) as { last_seq: number };

  return formatCaseNumber(year, bump.last_seq);
}

/** Backfill legacy sessions that predate case numbers (ordered by id within each year). */
export function backfillMissingCaseNumbers(
  db: Database.Database,
  rows: { id: number; createdAt: string; caseNumber: string | null }[],
): void {
  const missing = rows
    .filter(r => !r.caseNumber)
    .sort((a, b) => a.id - b.id);

  if (!missing.length) return;

  const update = db.prepare(`UPDATE troubleshoot_sessions SET case_number = ? WHERE id = ?`);

  for (const row of missing) {
    const year = new Date(row.createdAt).getFullYear() || new Date().getFullYear();
    const caseNumber = allocateCaseNumber(db, year);
    update.run(caseNumber, row.id);
  }
}