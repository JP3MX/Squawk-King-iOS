/** Squawk King diagnostic case ID format: SK{YYYY}-{####} e.g. SK2026-0001 */

const CASE_PATTERN = /^SK(\d{4})-(\d{4})$/i;
const CASE_SHORT_PATTERN = /^SK(\d{2})-(\d{1,4})$/i;

export function formatCaseNumber(year: number, sequence: number): string {
  const y = String(year);
  const seq = String(sequence).padStart(4, "0");
  return `SK${y}-${seq}`;
}

/** Normalize user input (SK2026-0001, SK26-0001, sk 2026-1) to canonical SKYYYY-#### */
export function normalizeCaseNumber(input: string): string | null {
  const raw = input.trim().toUpperCase().replace(/\s+/g, "");
  if (!raw) return null;

  const full = raw.match(CASE_PATTERN);
  if (full) return `SK${full[1]}-${full[2]}`;

  const short = raw.match(CASE_SHORT_PATTERN);
  if (short) {
    const year = short[1].length === 2 ? `20${short[1]}` : short[1];
    const seq = String(Number(short[2])).padStart(4, "0");
    return `SK${year}-${seq}`;
  }

  return null;
}

export function isValidCaseNumber(input: string): boolean {
  return normalizeCaseNumber(input) !== null;
}