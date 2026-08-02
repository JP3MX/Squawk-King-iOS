import { MAINTENANCE_DISCLAIMER } from "@shared/constants";
import {
  rankPalmasCases,
  detectSessionMode,
  JP3_MECHANIC,
  JP3_CERT,
  type RankedPalmasCase,
  type IASessionMode,
} from "./agent";
import {
  searchApprovedSources,
  buildCorpusStopResponse,
  formatSupportingSource,
  sourcesToReferences,
  type ApprovedSource,
  type CorpusSearchResult,
} from "./corpusAuthority";
import { assessDomainScope, buildOutOfDomainResponse } from "./domainRestriction";

export interface LocalAnalyzeInput {
  symptom: string;
  tailNumber?: string;
  aircraftType?: string;
  history?: { role: "ai" | "mechanic"; content: string }[];
  mode?: IASessionMode;
}

export interface LocalAnalyzeResult {
  disclaimer?: string;
  likelyCause: string;
  nextStep: string;
  whyThisStep: string;
  system: string;
  severity: "info" | "warning" | "critical";
  sessionComplete: boolean;
  resolution?: string;
  partsThatMayBeNeeded?: string[];
  references?: string[];
  sources?: ApprovedSource[];
  supportingSource?: string;
  stopped?: boolean;
  corpusAuthority?: boolean;
  matchedCase?: { tailNumber: string; aircraftType?: string; score: number };
  sessionMode?: IASessionMode;
}

export function isLocalBrainEnabled(): boolean {
  const mode = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  if (mode === "local") return true;
  return process.env.IA_USE_LOCAL_BRAIN === "1" || process.env.IA_USE_LOCAL_BRAIN === "true";
}

const SYSTEM_KEYWORDS: Record<string, string[]> = {
  engine: ["engine", "rough", "oil", "rpm", "mag", "magneto", "ignition", "cylinder", "carb", "mixture", "start", "idle", "compression", "cht", "egt"],
  fuel: ["fuel", "carb", "mixture", "leak", "smell", "vapor"],
  electrical: ["alternator", "battery", "ammeter", "voltage", "charging", "bus", "circuit"],
  avionics: ["radio", "com", "nav", "gps", "garmin", "transponder", "mic", "audio", "autopilot", "ads-b", "pfd", "mfd"],
  landing_gear: ["gear", "wheel", "brake", "shimmy", "oleo", "strut"],
  propeller: ["prop", "propeller", "nick", "governor", "gov"],
  vacuum: ["suction", "vacuum", "gyro", "attitude"],
  airframe: ["airframe", "flap", "door", "cowling", "light", "cabin", "vent", "annual", "100 hour", "inspection"],
};

function detectSystem(symptom: string): string {
  const sym = symptom.toLowerCase();
  let best = "airframe";
  let bestScore = 0;
  for (const [system, words] of Object.entries(SYSTEM_KEYWORDS)) {
    const score = words.filter(w => sym.includes(w)).length;
    if (score > bestScore) {
      bestScore = score;
      best = system;
    }
  }
  return best;
}

function detectSeverity(symptom: string): "info" | "warning" | "critical" {
  const sym = symptom.toLowerCase();
  if (/(shut\s*off|fire|smoke|flame|won'?t start|total loss|emergency)/i.test(sym)) return "critical";
  if (/(inop|drop|fluctuat|leak|rough|vibrat|overheat|low oil|no pressure)/i.test(sym)) return "warning";
  return "info";
}

function buildSearchQuery(symptom: string, history: { role: "ai" | "mechanic"; content: string }[]): string {
  const mechanicNotes = history.filter(t => t.role === "mechanic").map(t => t.content).join(" ");
  return `${symptom} ${mechanicNotes}`.trim();
}

function extractInspectStep(work: string): string | null {
  const inspectPatterns = [
    /inspected[^.]{10,180}\./i,
    /checked[^.]{10,180}\./i,
    /verified[^.]{10,180}\./i,
    /assured[^.]{10,180}\./i,
    /cleaned[^.]{10,180}\./i,
    /measured[^.]{10,180}\./i,
    /attempted to duplicate[^.]{5,120}\./i,
    /pilot report[^.]{10,200}\./i,
  ];
  for (const re of inspectPatterns) {
    const m = work.match(re);
    if (m) return m[0].trim();
  }
  return null;
}

function extractRepairStep(work: string): string | null {
  const repairPatterns = [
    /removed[^.]{10,200}\./i,
    /replaced[^.]{10,200}\./i,
    /installed[^.]{10,200}\./i,
    /adjusted[^.]{10,200}\./i,
    /serviced[^.]{10,200}\./i,
    /timed[^.]{10,200}\./i,
    /performed post inspection engine run[^.]{0,120}\./i,
    /ops check[^.]{5,120}\./i,
  ];
  for (const re of repairPatterns) {
    const m = work.match(re);
    if (m) return m[0].trim();
  }
  return null;
}

function extractInspectionStep(work: string): string | null {
  const patterns = [
    /accomplished[^.]{10,200}\./i,
    /completed[^.]{10,200}inspection[^.]{0,80}\./i,
    /inspected[^.]{10,200}\./i,
    /leak check satisfactory[^.]{0,40}\./i,
    /torqued[^.]{10,160}\./i,
  ];
  for (const re of patterns) {
    const m = work.match(re);
    if (m) return m[0].trim();
  }
  return null;
}

function mechanicFindingOk(text: string): boolean {
  return /(no defect|no trouble|satisfactory|within spec|ops check good|could not duplicate|good|normal|in the green)/i.test(text);
}

function mechanicFoundIssue(text: string): boolean {
  return /(found|broken|corrosion|loose|cracked|leak|failed|worn|missing|defect|fractured)/i.test(text);
}

function wrapResult(
  partial: Omit<LocalAnalyzeResult, "corpusAuthority" | "sources" | "references" | "supportingSource"> & {
    sources?: ApprovedSource[];
    references?: string[];
    supportingSource?: string;
  },
  corpus: CorpusSearchResult,
): LocalAnalyzeResult {
  const sources = partial.sources ?? corpus.sources;
  return {
    ...partial,
    disclaimer: MAINTENANCE_DISCLAIMER,
    corpusAuthority: true,
    sources,
    references: partial.references ?? sourcesToReferences(sources),
    supportingSource: partial.supportingSource ?? formatSupportingSource(sources),
  };
}

function stepFromSquawkCase(
  symptom: string,
  top: RankedPalmasCase,
  turnIndex: number,
  corpus: CorpusSearchResult,
): Pick<LocalAnalyzeResult, "likelyCause" | "nextStep" | "whyThisStep"> {
  const inspect = extractInspectStep(top.workPerformed);
  const repair = extractRepairStep(top.workPerformed);
  const squawkText = top.squawk?.trim() || symptom.trim();
  const primary = corpus.primarySource?.citation ?? `${top.tailNumber} work log`;

  const likelyCause =
    squawkText.length > 20
      ? `Per approved work log (${primary}): discrepancy aligns with documented squawk — ${squawkText.slice(0, 120)}.`
      : `Per approved work log on ${top.tailNumber}: matches ${JP3_MECHANIC}'s documented troubleshooting pattern.`;

  if (turnIndex === 0) {
    const nextStep = inspect
      ? inspect.charAt(0).toUpperCase() + inspect.slice(1)
      : `Record tail number, ACTT/TACH, and pilot squawk verbatim; inspect wiring, linkages, and timing per ${primary} before replacing components.`;
    const whyThisStep = inspect
      ? `Source: ${primary} — inspect-before-replace sequencing from the corpus, not AI inference.`
      : `Source: ${JP3_MECHANIC} methodology + ${primary}.`;
    return { likelyCause, nextStep, whyThisStep };
  }

  if (repair) {
    return {
      likelyCause,
      nextStep: repair.charAt(0).toUpperCase() + repair.slice(1),
      whyThisStep: `Source: ${primary} — corrective path documented after inspection on similar case.`,
    };
  }

  return {
    likelyCause,
    nextStep: "Perform ops check and, if engine-related, a post-inspection run documenting mag drops, oil pressure, and temps.",
    whyThisStep: `Source: ${primary} — ops check required before return to service per approved logbook entry.`,
  };
}

function stepFromInspectionCase(
  symptom: string,
  top: RankedPalmasCase,
  turnIndex: number,
  corpus: CorpusSearchResult,
): Pick<LocalAnalyzeResult, "likelyCause" | "nextStep" | "whyThisStep"> {
  const step = extractInspectionStep(top.workPerformed);
  const primary = corpus.primarySource?.citation ?? `${top.tailNumber} inspection entry`;
  const likelyCause = `Per inspection documentation (${primary}): ${symptom.slice(0, 100)}.`;

  if (turnIndex === 0) {
    return {
      likelyCause,
      nextStep: step
        ? step.charAt(0).toUpperCase() + step.slice(1)
        : `Record full aircraft identity block, then begin systematic inspection per FAR 91.409(b) and OEM checklist cited in ${primary}.`,
      whyThisStep: `Source: ${primary} — inspection sequencing from approved documentation.`,
    };
  }

  return {
    likelyCause,
    nextStep: "Document findings (including 'no defects noted'), torque/safety-wire disturbed hardware, leak-check, and ops-check affected systems.",
    whyThisStep: `Source: ${primary} — documentation and ops-check discipline from approved inspection entry.`,
  };
}

/** Offline diagnosis — corpus is boss; AI logic only applies approved sources */
export function analyzeLocally(input: LocalAnalyzeInput): LocalAnalyzeResult {
  const history = input.history ?? [];
  const sessionMode = input.mode ?? detectSessionMode(input.symptom);
  const searchQuery = buildSearchQuery(input.symptom, history);

  const scope = assessDomainScope(searchQuery);
  if (!scope.inScope) {
    return { ...buildOutOfDomainResponse(sessionMode), sessionMode };
  }

  const corpus = searchApprovedSources(searchQuery, input.aircraftType, sessionMode);

  if (!corpus.hasApprovedCoverage) {
    return { ...buildCorpusStopResponse(sessionMode), sessionMode };
  }

  const mechanicTurns = history.filter(t => t.role === "mechanic");
  const turnIndex = mechanicTurns.length;
  const ranked = rankPalmasCases(searchQuery, input.aircraftType, 3, sessionMode);
  const top = ranked[0];
  const system = detectSystem(searchQuery);
  const severity = detectSeverity(searchQuery);
  const stepFn = sessionMode === "squawk" ? stepFromSquawkCase : stepFromInspectionCase;

  if (turnIndex > 0) {
    const lastFinding = mechanicTurns[mechanicTurns.length - 1]?.content ?? "";

    if (mechanicFindingOk(lastFinding) && turnIndex >= 2) {
      const primary = corpus.primarySource?.citation ?? "approved sources";
      const resolution =
        sessionMode === "squawk"
          ? `${input.tailNumber ?? top?.tailNumber ?? "Aircraft"} — squawk could not be duplicated after inspection per ${primary}. Ops check documented. Aircraft OK for return to service. ${JP3_CERT}`
          : `${input.tailNumber ?? top?.tailNumber ?? "Aircraft"} — inspection findings documented per ${primary}. Ops checks satisfactory. Approved for return to service. ${JP3_CERT}`;
      return wrapResult(
        {
          likelyCause:
            sessionMode === "squawk"
              ? `Per ${primary}: inspection does not confirm a repeatable fault.`
              : `Per ${primary}: inspection section complete — document findings and proceed.`,
          nextStep:
            sessionMode === "squawk"
              ? "Document findings in the logbook and perform post-inspection run if engine-related."
              : "Write logbook entry with manual citations, ops check results, and airworthy sign-off language.",
          whyThisStep: `Source: ${primary} — sign-off only after documented ops check.`,
          system,
          severity: "info",
          sessionComplete: true,
          resolution,
          sessionMode,
          matchedCase: top ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score } : undefined,
        },
        corpus,
      );
    }

    if (mechanicFoundIssue(lastFinding) && top) {
      const repair = extractRepairStep(top.workPerformed);
      return wrapResult(
        {
          ...stepFn(input.symptom, top, turnIndex, corpus),
          system,
          severity,
          sessionComplete: false,
          sessionMode,
          partsThatMayBeNeeded: repair?.match(/p\/n[:\s]*[\w-]+/gi)?.slice(0, 3),
          matchedCase: { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score },
        },
        corpus,
      );
    }
  }

  if (top && top.score >= 2) {
    return wrapResult(
      {
        ...stepFn(input.symptom, top, turnIndex, corpus),
        system,
        severity,
        sessionComplete: false,
        sessionMode,
        matchedCase: { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score },
      },
      corpus,
    );
  }

  const manualOrFaa = corpus.sources.find(s => s.type === "manual" || s.type === "faa_guidance");
  if (manualOrFaa) {
    return wrapResult(
      {
        likelyCause: `Per ${manualOrFaa.citation}: initial assessment for ${input.symptom.slice(0, 120)}.`,
        nextStep: `Follow the procedure described in ${manualOrFaa.citation} — ${manualOrFaa.excerpt.slice(0, 200)}`,
        whyThisStep: `No matching logbook case at sufficient score; recommendation drawn from approved manual/FAA source only.`,
        system,
        severity,
        sessionComplete: false,
        sessionMode,
      },
      corpus,
    );
  }

  return { ...buildCorpusStopResponse(sessionMode), sessionMode };
}