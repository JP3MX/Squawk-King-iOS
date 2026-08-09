import { CORPUS_UNAVAILABLE_MESSAGE, MAINTENANCE_DISCLAIMER } from "@shared/constants";
import {
  detectSessionMode,
  rankPalmasCases,
  redactCredentials,
  JP3_MECHANIC,
  type IASessionMode,
  type RankedPalmasCase,
} from "./agent";
import { detectAtaSystem } from "@shared/ataChapters";
import { getRankedManualSources, type RankedManualSource } from "./manuals";
import { getRankedRegulatorySources, type RankedRegulatorySource } from "./regulatory";
import { getRankedAtaReferences, type RankedAtaReference } from "./references";

export type ApprovedSourceType =
  | "logbook"
  | "manual"
  | "service_bulletin"
  | "inspection_documentation"
  | "faa_guidance";

export interface ApprovedSource {
  type: ApprovedSourceType;
  citation: string;
  excerpt: string;
  score: number;
  url?: string;
}

export interface CorpusSearchResult {
  mode: IASessionMode;
  query: string;
  sources: ApprovedSource[];
  hasApprovedCoverage: boolean;
  primarySource?: ApprovedSource;
}

const MIN_LOGBOOK_SCORE = 2;
const MIN_MANUAL_SCORE = 3;
const MIN_REGULATORY_SCORE = 2;

const GENERIC_QUERY_WORDS = new Set([
  "about", "after", "aircraft", "annual", "check", "completely", "during", "engine",
  "inspection", "issue", "problem", "squawk", "unknown", "verifying", "when", "with",
  "without", "would", "could", "should", "there", "their", "have", "from", "this", "that",
]);

function symptomKeywords(symptom: string): string[] {
  return symptom
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(w => w.length > 3 && !GENERIC_QUERY_WORDS.has(w));
}

function keywordHits(symptom: string, source: ApprovedSource): number {
  const words = symptomKeywords(symptom);
  if (!words.length) return 0;
  const blob = `${source.citation} ${source.excerpt}`.toLowerCase();
  return words.filter(w => blob.includes(w)).length;
}

/** Manual/FAA hits must overlap the mechanic's words — corpus is boss, not keyword spam */
function filterSourcesByQuery(symptom: string, sources: ApprovedSource[]): ApprovedSource[] {
  const hasLogbook = sources.some(
    s => (s.type === "logbook" || s.type === "inspection_documentation") && s.score >= MIN_LOGBOOK_SCORE,
  );
  if (hasLogbook) return sources;

  return sources.filter(s => {
    if (s.type === "logbook" || s.type === "inspection_documentation") return true;
    if (s.type === "faa_guidance") return keywordHits(symptom, s) >= 1;
    return keywordHits(symptom, s) >= 2;
  });
}

function logbookSourceType(mode: IASessionMode): ApprovedSourceType {
  if (mode === "inspection") return "inspection_documentation";
  return "logbook";
}

function logbookToSource(entry: RankedPalmasCase, mode: IASessionMode): ApprovedSource {
  const refs = entry.references?.filter(Boolean).join("; ");
  const squawk = entry.squawk?.trim();
  // Already redacted at corpus load time (agent.ts loadCorpus); redact again
  // here as a defense-in-depth backstop in case this is ever called with
  // data from a source that bypasses that load path.
  const excerpt = redactCredentials((entry.workLog || entry.workPerformed).slice(0, 500));
  const citation = [
    `${entry.tailNumber}${entry.aircraftType ? ` (${entry.aircraftType})` : ""}`,
    squawk ? `Squawk: ${squawk.slice(0, 120)}` : null,
    `${JP3_MECHANIC} work log`,
    refs ? `Refs: ${refs}` : null,
  ]
    .filter(Boolean)
    .join(" — ");

  return {
    type: logbookSourceType(mode),
    citation,
    excerpt,
    score: entry.score,
  };
}

function manualToSource(m: RankedManualSource): ApprovedSource {
  const type: ApprovedSourceType =
    m.docType === "inspection_procedure" ? "inspection_documentation" : "manual";
  return {
    type,
    citation: m.citation,
    excerpt: redactCredentials(m.excerpt.slice(0, 500)),
    score: m.score,
  };
}

function regulatoryToSource(r: RankedRegulatorySource): ApprovedSource {
  return {
    type: "faa_guidance",
    citation: r.citation,
    excerpt: redactCredentials(r.excerpt.slice(0, 400)),
    score: r.score,
    url: r.url,
  };
}

function ataReferenceToSource(r: RankedAtaReference): ApprovedSource {
  const isReg = r.ata === "REG";
  return {
    type: isReg ? "faa_guidance" : "manual",
    citation: `${r.label}: ${r.citation}`,
    // Include chapter title + document name so query keyword filtering can retain chapter hits
    excerpt: redactCredentials(
      `ATA chapter ${r.ata} ${r.title}. Reference document: ${r.citation}. Use this approved citation when work falls under ${r.label}.`,
    ),
    score: Math.max(r.score, MIN_MANUAL_SCORE),
  };
}

/** Search Joe Palmas corpus + manuals + FAA guidance + ATA reference catalog — corpus is the authority */
export function searchApprovedSources(
  symptom: string,
  aircraftType?: string,
  mode?: IASessionMode,
): CorpusSearchResult {
  const query = symptom.trim();
  const sessionMode = mode ?? detectSessionMode(query);
  const sources: ApprovedSource[] = [];
  const detectedAta = detectAtaSystem(query).code;

  for (const c of rankPalmasCases(query, aircraftType, 3, sessionMode)) {
    if (c.score >= MIN_LOGBOOK_SCORE) sources.push(logbookToSource(c, sessionMode));
  }

  for (const m of getRankedManualSources(query, aircraftType, 4)) {
    if (m.score >= MIN_MANUAL_SCORE) sources.push(manualToSource(m));
  }

  for (const r of getRankedRegulatorySources(query, 4)) {
    if (r.score >= MIN_REGULATORY_SCORE) sources.push(regulatoryToSource(r));
  }

  const ataSources: ApprovedSource[] = [];
  for (const r of getRankedAtaReferences(query, 4, detectedAta)) {
    if (r.score >= 2) ataSources.push(ataReferenceToSource(r));
  }
  sources.push(...ataSources);

  // ATA catalog hits are pre-ranked by chapter match — keep them even when generic
  // keyword filters would drop sparse document titles (e.g. "SB480F" vs "mag drop").
  const filtered = [
    ...filterSourcesByQuery(
      query,
      sources.filter(s => !ataSources.includes(s)),
    ),
    ...ataSources,
  ].sort((a, b) => b.score - a.score);

  return {
    mode: sessionMode,
    query,
    sources: filtered,
    hasApprovedCoverage: filtered.length > 0,
    primarySource: filtered[0],
  };
}

export function formatSupportingSource(sources: ApprovedSource[]): string {
  if (!sources.length) return "";
  const labels = sources.slice(0, 3).map(s => {
    const kind =
      s.type === "logbook"
        ? "Work log"
        : s.type === "inspection_documentation"
          ? "Inspection doc"
          : s.type === "faa_guidance"
            ? "FAA"
            : "Manual";
    return `${kind}: ${s.citation}`;
  });
  return labels.join(" | ");
}

export function sourcesToReferences(sources: ApprovedSource[]): string[] {
  return sources.slice(0, 4).map(s => {
    const prefix =
      s.type === "faa_guidance"
        ? "FAA"
        : s.type === "manual"
          ? "Manual"
          : s.type === "inspection_documentation"
            ? "Inspection"
            : "Logbook";
    return `${prefix} — ${s.citation}`;
  });
}

/** Block injected into LLM prompts — AI may only use this material */
export function buildApprovedSourcesBlock(result: CorpusSearchResult): string {
  if (!result.hasApprovedCoverage) {
    return `\n\nAPPROVED SOURCES: NONE MATCH THIS QUERY.\nYou MUST set stopped: true and state: "${CORPUS_UNAVAILABLE_MESSAGE}"`;
  }

  const blocks = result.sources.map((s, i) => {
    const url = s.url ? `\nURL: ${s.url}` : "";
    return `[${i + 1}] TYPE: ${s.type} | CITATION: ${s.citation}${url}\nEXCERPT: ${s.excerpt}`;
  });

  return `\n\nAPPROVED SOURCES (corpus authority — use ONLY these; cite by number in references):\n${blocks.join("\n\n---\n\n")}`;
}

export function buildCorpusStopResponse(mode: IASessionMode) {
  return {
    disclaimer: MAINTENANCE_DISCLAIMER,
    stopped: true,
    corpusAuthority: true,
    corpusUnavailable: true,
    likelyCause: CORPUS_UNAVAILABLE_MESSAGE,
    nextStep:
      "Stop — do not proceed on guesswork. Add tail number, aircraft type, and a more specific squawk or inspection item, then consult the OEM maintenance manual and applicable AD/SB directly.",
    whyThisStep: CORPUS_UNAVAILABLE_MESSAGE,
    system: "ATA 20 — Standard Practices — Airframe",
    severity: "warning" as const,
    sessionComplete: false,
    supportingSource: "",
    sources: [] as ApprovedSource[],
    references: [] as string[],
    sessionMode: mode,
    aiEnabled: true,
  };
}