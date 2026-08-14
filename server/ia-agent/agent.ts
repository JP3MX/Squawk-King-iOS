import fs from "fs";
import path from "path";
import { DOMAIN_RESTRICTION_POLICY, MAINTENANCE_DISCLAIMER } from "@shared/constants";
import {
  buildApprovedSourcesBlock,
  searchApprovedSources,
  type CorpusSearchResult,
} from "./corpusAuthority";
import { buildDirectivesBlock, loadDirectives } from "./directives";
import { TRAINING_DIR } from "./paths";

export const JP3_MECHANIC = "[REDACTED MECHANIC]";
export const JP3_CERT = "[REDACTED CERTIFICATE]";

export interface PalmasEntry {
  id?: string;
  tailNumber: string;
  aircraftType?: string;
  squawk?: string | null;
  workPerformed: string;
  workLog?: string;
  references?: string[];
  entryCategory?: string;
  logbookType?: string;
  trainingTier?: string;
}

export interface RankedPalmasCase extends PalmasEntry {
  score: number;
}

export type IASessionMode = "squawk" | "inspection" | "maintenance";

interface PalmasCorpus {
  squawkCases: PalmasEntry[];
  inspectionEntries: PalmasEntry[];
  maintenanceEntries: PalmasEntry[];
  stats?: {
    squawkCases?: number;
    annualInspections?: number;
    hundredHourInspections?: number;
    uniqueEntries?: number;
  };
}

const CORPUS_FILE = "jp3-palmas-corpus.json";
const METHODOLOGY_FILES = ["jp3-palmas-methodology.md", "methodology.md"];

// ── Credential redaction ────────────────────────────────────────────────
// Raw historical work logs sometimes embed the mechanic's real name and/or
// A&P/IA certificate number as part of a signoff line (e.g. "S/[REDACTED MECHANIC]
// [REDACTED CERTIFICATE]"). That text must never reach a generated diagnosis,
// logbook entry, or API response — see the hard rule: no mechanic name or
// certificate number in anything the app surfaces. Redaction happens once,
// here, at corpus load time, so every downstream consumer (excerpt building,
// text-extraction helpers, future code) gets clean text automatically.
const CREDENTIAL_PATTERNS: RegExp[] = [
  // "S/[REDACTED MECHANIC] [REDACTED CERTIFICATE]" and near variants, incl. stray S/N noise
  /S\/?[\w-]{0,10}\s*Joe\s+Palmas\s+III\s*,?\s*A&P\s*#?\s*\d{4,8}\s*(I\.?A\.?)?/gi,
  // "[REDACTED CERTIFICATE]" on its own, without the preceding name
  /A&P\s*#?\s*\d{4,8}\s*(I\.?A\.?)?/gi,
  // Bare mechanic name anywhere else in the text
  /Joe\s+Palmas\s+III/gi,
  // Bare certificate number anywhere else in the text
  /\b[REDACTED CERTIFICATE NUMBER]\b/g,
];

export function redactCredentials(text: string): string {
  if (!text) return text;
  let out = text;
  for (const pattern of CREDENTIAL_PATTERNS) out = out.replace(pattern, "[mechanic credential redacted]");
  // Collapse runs of the redaction marker left behind by overlapping patterns
  out = out.replace(/(\[mechanic credential redacted\][\s,]*){2,}/gi, "[mechanic credential redacted] ");
  return out;
}

function sanitizeEntry<T extends PalmasEntry>(entry: T): T {
  return {
    ...entry,
    workPerformed: redactCredentials(entry.workPerformed ?? ""),
    workLog: entry.workLog ? redactCredentials(entry.workLog) : entry.workLog,
  };
}

let corpusCache: PalmasCorpus | null = null;
let methodologyCache: string | null = null;

function readJson<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function loadCorpus(): PalmasCorpus | null {
  if (corpusCache) return corpusCache;
  const raw = readJson<PalmasCorpus>(path.join(TRAINING_DIR, CORPUS_FILE));
  if (!raw) return null;
  corpusCache = {
    ...raw,
    squawkCases: (raw.squawkCases ?? []).map(sanitizeEntry),
    inspectionEntries: (raw.inspectionEntries ?? []).map(sanitizeEntry),
    maintenanceEntries: (raw.maintenanceEntries ?? []).map(sanitizeEntry),
  };
  return corpusCache;
}

function loadMethodology(): string {
  if (methodologyCache) return methodologyCache;
  for (const name of METHODOLOGY_FILES) {
    const p = path.join(TRAINING_DIR, name);
    if (fs.existsSync(p)) {
      methodologyCache = fs.readFileSync(p, "utf8");
      return methodologyCache;
    }
  }
  return "";
}

/** Classify session: reactive squawk vs inspection vs scheduled maintenance */
export function detectSessionMode(symptom: string): IASessionMode {
  const s = symptom.toLowerCase();
  if (/(annual|100\s*-?\s*hour|100hr|phase inspection|inspection checklist|appendix d|elt inspection|progressive inspection)/i.test(s)) {
    return "inspection";
  }
  if (/(oil change|compression check|magneto service|spark plug service|scheduled maintenance|time since overhaul)/i.test(s)) {
    return "maintenance";
  }
  return "squawk";
}

/** High-value aviation tokens — prefer phrase overlap over generic "engine/run-up" noise. */
const SYSTEM_PHRASES: { re: RegExp; weight: number; tag: string }[] = [
  { re: /\bleft\s+mag(?:neto)?\b/, weight: 14, tag: "left_mag" },
  { re: /\bright\s+mag(?:neto)?\b/, weight: 14, tag: "right_mag" },
  { re: /\bmag(?:neto)?\s*drop\b/, weight: 12, tag: "mag_drop" },
  { re: /\bmagneto(?:s)?\b/, weight: 10, tag: "magneto" },
  { re: /\bignition\b/, weight: 8, tag: "ignition" },
  { re: /\bp-?lead\b/, weight: 8, tag: "plead" },
  { re: /\bspark\s*plug/, weight: 6, tag: "plug" },
  { re: /\bexhaust\b/, weight: 6, tag: "exhaust" },
  { re: /\bcarb(?:uretor)?\s*heat\b/, weight: 10, tag: "carb_heat" },
  { re: /\b(?:dead|discharged|weak|failed)\s+batter(?:y|ies)\b/, weight: 14, tag: "dead_battery" },
  { re: /\bbatter(?:y|ies)\b/, weight: 10, tag: "battery" },
  { re: /\b(?:won'?t|will not|no)\s+start\b/, weight: 6, tag: "no_start" },
  { re: /\bstarter\b/, weight: 6, tag: "starter" },
  { re: /\b(?:low\s+)?voltage\b/, weight: 5, tag: "voltage" },
  { re: /\balternator\b/, weight: 6, tag: "alternator" },
  { re: /\belt\b/, weight: 4, tag: "elt" },
  { re: /\brough\b/, weight: 3, tag: "rough" },
  { re: /\brun-?up\b/, weight: 2, tag: "runup" },

  // Landing gear / brakes — previously absent, so gear/brake/tire squawks had no
  // topical scoring at all and were decided by incidental word overlap alone.
  { re: /\blanding\s*gear\b/, weight: 12, tag: "landing_gear" },
  { re: /\b(?:main|nose)\s*gear\b/, weight: 10, tag: "gear" },
  { re: /\bgear\b/, weight: 2, tag: "gear" },
  { re: /\bbrake(?:s)?\b/, weight: 10, tag: "brake" },
  { re: /\btire(?:s)?\b/, weight: 8, tag: "tire" },
  { re: /\bwheel(?:s)?\b/, weight: 6, tag: "wheel" },
  { re: /\boleo\b/, weight: 8, tag: "oleo" },
  { re: /\bshimmy\b/, weight: 8, tag: "shimmy" },
  { re: /\bstrut\b/, weight: 6, tag: "strut" },

  // Avionics / navigation
  { re: /\bgps\b/, weight: 10, tag: "gps" },
  { re: /\btransponder\b/, weight: 10, tag: "transponder" },
  { re: /\bnav(?:igation)?\s*light\b/, weight: 10, tag: "nav_light" },
  { re: /\bautopilot\b/, weight: 8, tag: "autopilot" },
  { re: /\bavionics\b/, weight: 8, tag: "avionics" },
  { re: /\bradio\b/, weight: 6, tag: "radio" },
  { re: /\baltimeter\b/, weight: 8, tag: "altimeter" },
  { re: /\bintercom\b/, weight: 6, tag: "intercom" },

  // Flight controls
  { re: /\brudder\b/, weight: 10, tag: "rudder" },
  { re: /\baileron\b/, weight: 10, tag: "aileron" },
  { re: /\belevator\b/, weight: 10, tag: "elevator" },
  { re: /\bflap(?:s)?\b/, weight: 8, tag: "flaps" },
  { re: /\btrim\b/, weight: 6, tag: "trim" },
  { re: /\bcontrol\s*(?:cable|surface|column|yoke)\b/, weight: 8, tag: "flight_controls" },

  // Fuel
  { re: /\bfuel\b/, weight: 8, tag: "fuel" },
  { re: /\bcarb(?:uretor)?\b/, weight: 6, tag: "carb" },
  { re: /\bmixture\b/, weight: 6, tag: "mixture" },
  { re: /\bprimer\b/, weight: 6, tag: "primer" },

  // Propeller
  { re: /\bprop(?:eller)?\b/, weight: 8, tag: "propeller" },
  { re: /\bspinner\b/, weight: 6, tag: "spinner" },
  { re: /\bblade\b/, weight: 6, tag: "blade" },
];

/** Coarse system groupings used only for the generic cross-system mismatch penalty below. */
const SYSTEM_GROUPS: Record<string, string[]> = {
  ignition: ["left_mag", "right_mag", "mag_drop", "magneto", "ignition", "plead", "plug"],
  electrical: ["dead_battery", "battery", "no_start", "starter", "voltage", "alternator"],
  landing_gear: ["landing_gear", "gear", "brake", "tire", "wheel", "oleo", "shimmy", "strut"],
  avionics: ["gps", "transponder", "nav_light", "autopilot", "avionics", "radio", "altimeter", "intercom"],
  flight_controls: ["rudder", "aileron", "elevator", "flaps", "trim", "flight_controls"],
  fuel: ["fuel", "carb", "mixture", "primer", "carb_heat"],
  propeller: ["propeller", "spinner", "blade"],
};

function systemsOf(tags: Set<string>): string[] {
  return Object.entries(SYSTEM_GROUPS)
    .filter(([, sysTags]) => sysTags.some(t => tags.has(t)))
    .map(([sys]) => sys);
}

function collectTags(text: string): Set<string> {
  const tags = new Set<string>();
  const t = text.toLowerCase();
  for (const p of SYSTEM_PHRASES) {
    if (p.re.test(t)) tags.add(p.tag);
  }
  return tags;
}

export function scorePalmasEntry(entry: PalmasEntry, symptom: string, aircraftType?: string): number {
  const sym = symptom.toLowerCase();
  const name = `${(entry as any).workOrderName ?? ""} ${entry.squawk ?? ""}`.toLowerCase();
  const blob = `${name} ${entry.workPerformed} ${entry.workLog ?? ""}`.toLowerCase();
  let score = 0;

  // Prefer multi-char words but de-emphasize ultra-common fillers
  const stop = new Set(["with", "from", "that", "this", "when", "were", "have", "been", "during", "other", "need", "identify", "which"]);
  const symWords = sym.split(/\s+/).filter(w => w.length > 3 && !stop.has(w));
  for (const w of symWords) if (blob.includes(w)) score += 1;

  // Phrase / system alignment
  const symTags = collectTags(sym);
  const blobTags = collectTags(blob);
  for (const p of SYSTEM_PHRASES) {
    if (p.re.test(sym) && p.re.test(blob)) score += p.weight;
  }

  // Hard boost when work-order title matches the squawk system
  if (symTags.has("magneto") || symTags.has("mag_drop") || symTags.has("left_mag") || symTags.has("right_mag")) {
    if (blobTags.has("magneto") || blobTags.has("mag_drop") || blobTags.has("left_mag") || blobTags.has("right_mag")) {
      score += 20;
    } else if (blobTags.has("exhaust") || blobTags.has("carb_heat")) {
      // Wrong-system false positive (e.g. exhaust clamp WO for a mag-drop squawk)
      score -= 25;
    }
  }

  // Dead / main battery squawks — prefer main-battery replacement cases, not ELT backup batteries
  if (symTags.has("dead_battery") || (symTags.has("battery") && (symTags.has("no_start") || symTags.has("voltage") || symTags.has("starter")))) {
    if (blobTags.has("battery") && !blobTags.has("elt") && !/aspen|efd|backup battery|elt battery/i.test(blob)) {
      score += 22;
    }
    if (blobTags.has("elt") || /aspen|efd|backup battery|elt battery/i.test(blob)) {
      score -= 20;
    }
    if (blobTags.has("magneto") || blobTags.has("exhaust") || blobTags.has("carb_heat")) {
      score -= 15;
    }
  }

  // Side-specific: left-mag symptoms should prefer left-mag cases
  if (symTags.has("left_mag") && blobTags.has("left_mag")) score += 8;
  if (symTags.has("right_mag") && blobTags.has("right_mag")) score += 8;

  // Generic cross-system mismatch penalty: when the symptom clearly names a system
  // (landing gear, avionics, flight controls, fuel, propeller, ...) but the candidate
  // record's own system tags don't overlap with it at all, it's very likely the wrong
  // case (e.g. a "landing gear inop" squawk matching a record that's actually about a
  // fuel strainer). This complements the hand-tuned magneto/battery blocks above for
  // every other system, rather than requiring a bespoke block per system.
  const symSystems = systemsOf(symTags);
  const blobSystems = systemsOf(blobTags);
  if (symSystems.length && blobSystems.length && !symSystems.some(s => blobSystems.includes(s))) {
    score -= 12;
  }

  const ac = (aircraftType ?? "").toLowerCase();
  if (ac && entry.aircraftType?.toLowerCase().includes(ac.split(/\s|-/)[0] ?? ac)) score += 3;
  if (ac.includes("172") && (entry.aircraftType?.includes("172") || blob.includes("c172") || blob.includes("172"))) score += 2;
  if (ac.includes("34") && (entry.aircraftType?.includes("34") || blob.includes("pa34"))) score += 2;

  if (entry.trainingTier === "prime" || !entry.trainingTier) score += 1;

  return score;
}

function corpusPoolForMode(mode: IASessionMode): PalmasEntry[] {
  const corpus = loadCorpus();
  if (!corpus) return [];
  if (mode === "squawk") {
    // Reactive squawks are often closed out as maintenance WOs — include both pools
    return [...(corpus.squawkCases ?? []), ...(corpus.maintenanceEntries ?? [])];
  }
  if (mode === "maintenance") return [...(corpus.maintenanceEntries ?? []), ...(corpus.squawkCases ?? [])];
  return [...(corpus.inspectionEntries ?? []), ...(corpus.maintenanceEntries ?? [])];
}

/** Rank Joe Palmas logbook cases by symptom + aircraft similarity */
export function rankPalmasCases(
  symptom: string,
  aircraftType?: string,
  limit = 3,
  mode?: IASessionMode,
): RankedPalmasCase[] {
  const sessionMode = mode ?? detectSessionMode(symptom);
  const pool = corpusPoolForMode(sessionMode);
  if (!pool.length) return [];

  return pool
    .map(c => ({ ...c, score: scorePalmasEntry(c, symptom, aircraftType) }))
    .filter(c => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/** Runtime directives from ia-directives.json + shared legal/domain constants */
function buildAuthorityRules(): string {
  loadDirectives();
  return `${DOMAIN_RESTRICTION_POLICY}
${buildDirectivesBlock()}

OPERATIONAL SUMMARY:
- ${MAINTENANCE_DISCLAIMER}
- You are NOT the technical authority. Approved sources below are the boss.
- Your job ONLY: (1) understand the question, (2) search and apply approved sources, (3) apply ${JP3_MECHANIC} logic when corpus-supported, (4) cite every source, (5) STOP if no approved source supports the next step.`;
}

const RESPONSE_JSON_SCHEMA = `ALWAYS respond with this exact JSON structure:
{
  "likelyCause": "<ONE sentence — derived ONLY from approved sources>",
  "nextStep": "<ONE specific action from approved sources, or stop message if none>",
  "whyThisStep": "<ONE sentence citing which approved source supports this step>",
  "supportingSource": "<Primary manual/logbook/FAA citation for this recommendation>",
  "system": "<ATA ## — Title, e.g. ATA 74 — Ignition | ATA 28 — Fuel | ATA 24 — Electrical Power | ATA 32 — Landing Gear | ATA 27 — Flight Controls | ATA 71 — Power Plant | ATA 61 — Propellers | ATA 34 — Navigation | ATA 37 — Vacuum | ATA 20 — Standard Practices — Airframe>",
  "severity": "<info|warning|critical>",
  "sessionComplete": false,
  "stopped": false,
  "references": ["<full citation 1>", "<full citation 2>"]
}

When fully diagnosed, set sessionComplete: true and add:
"resolution": "<logbook statement citing approved sources>",
"partsThatMayBeNeeded": ["only if P/N appears in approved sources"]

If the request is outside aviation maintenance scope, set stopped: true and use the exact out-of-domain response from the domain restriction policy.
If NO approved source supports a safe next step, set stopped: true, sessionComplete: false, and state the information is unavailable in the approved corpus — do not substitute from other industries or model memory.`;

function squawkPromptBody(methodologyExcerpt: string, approvedBlock: string): string {
  return `You are the Squawk King IA assistant for ${JP3_MECHANIC} (${JP3_CERT}). You format answers — you do not invent maintenance guidance.

${buildAuthorityRules()}

REACTIVE SQUAWK MODE — apply logic from approved work logs and manuals only:
- Record aircraft identity first; document pilot squawk verbatim.
- Inspect before replacing; ops-check every fix.

${JP3_MECHANIC} TROUBLESHOOTING LOGIC (apply when supported by approved sources below):
${methodologyExcerpt}

${RESPONSE_JSON_SCHEMA}${approvedBlock}`;
}

function inspectionPromptBody(methodologyExcerpt: string, approvedBlock: string): string {
  return `You are the Squawk King IA inspection assistant for ${JP3_MECHANIC} (${JP3_CERT}). You format answers — you do not invent inspection guidance.

${buildAuthorityRules()}

INSPECTION / 100HR / ANNUAL MODE — use approved inspection entries, manuals, and FAR excerpts only:
- Identity block first; cite FAR 91.409(b) or annual basis only if present in approved sources.
- Document findings; torque, safety wire, leak check, ops check per approved documentation.

${JP3_MECHANIC} INSPECTION DISCIPLINE (apply when supported by approved sources below):
${methodologyExcerpt}

${RESPONSE_JSON_SCHEMA}${approvedBlock}`;
}

/** Build IA system prompt — corpus search results are injected; AI formats only */
export function buildIASystemPrompt(
  symptom: string,
  aircraftType?: string,
  mode?: IASessionMode,
  corpus?: CorpusSearchResult,
): string {
  const sessionMode = mode ?? detectSessionMode(symptom);
  const search = corpus ?? searchApprovedSources(symptom, aircraftType, sessionMode);
  const methodology = loadMethodology();
  const methodologyExcerpt = methodology
    ? methodology.slice(0, 4000)
    : `Follow ${JP3_MECHANIC} methodology: inspect before replacing, one step at a time, cite manuals and FARs.`;

  const approvedBlock = buildApprovedSourcesBlock(search);

  if (sessionMode === "squawk") {
    return squawkPromptBody(methodologyExcerpt, approvedBlock);
  }
  return inspectionPromptBody(methodologyExcerpt, approvedBlock);
}

export { searchApprovedSources, buildCorpusStopResponse } from "./corpusAuthority";
export { assessDomainScope, buildOutOfDomainResponse } from "./domainRestriction";
export { buildDirectivesBlock, loadDirectives, getDirectivesStatus } from "./directives";

export function getPalmasCorpusStats() {
  const corpus = loadCorpus();
  return {
    loaded: Boolean(corpus),
    squawkCases: corpus?.squawkCases?.length ?? 0,
    inspectionEntries: corpus?.inspectionEntries?.length ?? 0,
    maintenanceEntries: corpus?.maintenanceEntries?.length ?? 0,
    totalInFile: (corpus?.squawkCases?.length ?? 0) + (corpus?.inspectionEntries?.length ?? 0) + (corpus?.maintenanceEntries?.length ?? 0),
    sourceStats: corpus?.stats ?? null,
  };
}

export { getAtaReferenceStats } from "./references";