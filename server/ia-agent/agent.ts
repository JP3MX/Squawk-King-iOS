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
  corpusCache = readJson<PalmasCorpus>(path.join(TRAINING_DIR, CORPUS_FILE));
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

export function scorePalmasEntry(entry: PalmasEntry, symptom: string, aircraftType?: string): number {
  const sym = symptom.toLowerCase();
  const blob = `${entry.squawk ?? ""} ${entry.workPerformed} ${entry.workLog ?? ""}`.toLowerCase();
  let score = 0;

  const symWords = sym.split(/\s+/).filter(w => w.length > 3);
  for (const w of symWords) if (blob.includes(w)) score += 2;

  const ac = (aircraftType ?? "").toLowerCase();
  if (ac && entry.aircraftType?.toLowerCase().includes(ac.split("-")[0] ?? ac)) score += 3;
  if (ac.includes("172") && (entry.aircraftType?.includes("172") || blob.includes("c172"))) score += 2;
  if (ac.includes("34") && (entry.aircraftType?.includes("34") || blob.includes("pa34"))) score += 2;

  if (entry.trainingTier === "prime" || !entry.trainingTier) score += 1;

  return score;
}

function corpusPoolForMode(mode: IASessionMode): PalmasEntry[] {
  const corpus = loadCorpus();
  if (!corpus) return [];
  if (mode === "squawk") return corpus.squawkCases ?? [];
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