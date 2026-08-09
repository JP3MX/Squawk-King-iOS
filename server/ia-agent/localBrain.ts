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
import { detectAtaSystem } from "@shared/ataChapters";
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

/** Detect system using ATA iSpec 2200 chapter codes (e.g. "ATA 74 — Ignition") */
function detectSystem(symptom: string): string {
  return detectAtaSystem(symptom).label;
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
  // Require whole-session clear language — do NOT treat "normal color" / "right mag normal" as cleared.
  if (/\b(still|however|but|except|rough|excessive|out of|failed|faulty|defective|scatter|inop|bad drop)\b/i.test(text)) {
    return false;
  }
  return /\b(no defect(?:s)?(?:\s+found)?|no trouble found|could not duplicate|ops check (?:good|satisfactory)|within (?:spec|limits)|squawk cleared|both mags (?:normal|good|within limits))\b/i.test(
    text,
  );
}

function mechanicFoundIssue(text: string): boolean {
  return /(found|broken|corrosion|loose|cracked|leak|failed|worn|missing|defect|fractured|excessive|rough|out of time|scatter|inop|faulty)/i.test(
    text,
  );
}

/** Magneto / mag-drop isolation — identify which mag is defective from run-up data. */
function isMagnetoSymptom(text: string): boolean {
  return /\b(mag(?:neto)?s?|mag\s*drop|ignition|p-?lead)\b/i.test(text);
}

type MagSide = "left" | "right" | "unknown";

function parseSuspectMagSide(text: string): MagSide {
  const t = text.toLowerCase();

  const leftDropM = t.match(/left\s+mag(?:neto)?[^\n.]{0,60}drop[^\d]{0,16}(\d{2,3})/i);
  const rightDropM = t.match(/right\s+mag(?:neto)?[^\n.]{0,60}drop[^\d]{0,16}(\d{2,3})/i);
  const leftRpm = leftDropM ? Number(leftDropM[1]) : null;
  const rightRpm = rightDropM ? Number(rightDropM[1]) : null;

  const leftHigh = leftRpm != null && leftRpm >= 150;
  const rightHigh = rightRpm != null && rightRpm >= 150;
  const leftLow = leftRpm != null && leftRpm < 150;
  const rightLow = rightRpm != null && rightRpm < 150;

  const leftRough = /left\s+mag(?:neto)?[^\n.]{0,80}\b(rough|excessive|faulty|defective|inop|out of time|scatter|bad)\b/i.test(
    t,
  );
  const rightRough = /right\s+mag(?:neto)?[^\n.]{0,80}\b(rough|excessive|faulty|defective|inop|out of time|scatter|bad)\b/i.test(
    t,
  );
  const leftOk = /left\s+mag(?:neto)?[^\n.]{0,60}\b(normal|smooth|good|ok|within)\b/i.test(t);
  const rightOk = /right\s+mag(?:neto)?[^\n.]{0,60}\b(normal|smooth|good|ok|within)\b/i.test(t);

  const leftBad = leftHigh || leftRough;
  const rightBad = rightHigh || rightRough;
  const leftGood = leftLow || leftOk;
  const rightGood = rightLow || rightOk;

  if (leftBad && !rightBad) return "left";
  if (rightBad && !leftBad) return "right";
  if (leftBad && rightGood) return "left";
  if (rightBad && leftGood) return "right";
  return "unknown";
}

function parseMagIsolationProgress(history: { role: string; content: string }[]): {
  hasRunupNumbers: boolean;
  plugsHarnessOk: boolean;
  magBodyIsolated: boolean;
  suspect: MagSide;
} {
  const mechanicText = history
    .filter(t => t.role === "mechanic")
    .map(t => t.content)
    .join("\n");
  const all = mechanicText;
  const suspect = parseSuspectMagSide(all);
  const hasRunupNumbers =
    /\b(1700|mag check|run-?up)\b/i.test(all) &&
    (/\b(left|right|l\/h|r\/h)\b/i.test(all) || /\bdrop\b/i.test(all));
  const plugsHarnessOk =
    /\b(plug|harness|lead)\b/i.test(all) &&
    /\b(ok|good|clean|normal|within|no crack|resistance within)\b/i.test(all) &&
    !/\b(plug|harness|lead)[^\n.]{0,40}(fouled|bad|failed|cracked|open)\b/i.test(all);
  const magBodyIsolated =
    /\b(p-?lead|swapped|swap).{0,40}(fault|stayed|remained|with)\b/i.test(all) ||
    /\b(timing|scatter|out of time|mag(?:neto)? body|internal)\b/i.test(all) ||
    /\b(conclude|isolated|defective|faulty).{0,40}mag/i.test(all) ||
    /\bmag.{0,40}(defective|faulty|failed|to replace|overhaul)\b/i.test(all);
  return { hasRunupNumbers, plugsHarnessOk, magBodyIsolated, suspect };
}

function magnetoIsolationResult(
  input: LocalAnalyzeInput,
  corpus: CorpusSearchResult,
  top: RankedPalmasCase | undefined,
): LocalAnalyzeResult | null {
  const history = input.history ?? [];
  const searchQuery = buildSearchQuery(input.symptom, history);
  if (!isMagnetoSymptom(searchQuery)) return null;

  const progress = parseMagIsolationProgress(history);
  const system = "ATA 74 — Ignition";
  const severity = detectSeverity(searchQuery);
  // Prefer ranked magneto case (e.g. N4203Q left mag failure) over generic corpus primary
  const primary =
    top && top.score >= 15
      ? `${top.tailNumber} (${top.aircraftType ?? "aircraft"}) — approved magneto work log`
      : (corpus.primarySource?.citation ?? "approved magneto/ignition corpus");
  const sideLabel = (s: MagSide) => (s === "left" ? "LEFT" : s === "right" ? "RIGHT" : "the affected");

  // Turn 0 — no mag check numbers yet
  if (!progress.hasRunupNumbers && progress.suspect === "unknown") {
    return wrapResult(
      {
        likelyCause: `Asymmetric mag drop / rough on one mag is typically an ignition-system fault (magneto, harness, or plug on the affected side) — isolate which magneto is defective before replacing parts (per ${primary}).`,
        nextStep:
          "Run mag check at 1700 RPM (or POH procedure). Record BOTH, LEFT-only, and RIGHT-only RPM drop and whether each is smooth or rough.",
        whyThisStep:
          "JP3 methodology: duplicate the squawk on the ground and identify the bad side (L vs R) before component replacement.",
        system,
        severity,
        sessionComplete: false,
        sessionMode: "squawk",
        matchedCase: top
          ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score }
          : undefined,
      },
      corpus,
    );
  }

  // Have side data, not yet plugs checked
  if (progress.suspect !== "unknown" && !progress.plugsHarnessOk && !progress.magBodyIsolated) {
    const side = sideLabel(progress.suspect);
    return wrapResult(
      {
        likelyCause: `${side} magneto circuit is the primary suspect — excessive/rough drop on that mag with the opposite mag normal points to the ${side.toLowerCase()} ignition path (magneto, harness, or plugs), not the good-side mag.`,
        nextStep: `Inspect spark plugs and ignition harness on the ${side.toLowerCase()} mag side (remove/inspect plugs for fouling/cracks; check lead resistance). Do not condemn the ${side.toLowerCase()} magneto until plugs/leads are ruled out.`,
        whyThisStep: `Asymmetric mag check data isolates the fault to the ${side.toLowerCase()} side; inspect-before-replace per approved magneto troubleshooting pattern (${primary}).`,
        system,
        severity,
        sessionComplete: false,
        sessionMode: "squawk",
        matchedCase: top
          ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score }
          : undefined,
      },
      corpus,
    );
  }

  // Plugs OK — still bad side → focus magneto
  if (progress.suspect !== "unknown" && progress.plugsHarnessOk && !progress.magBodyIsolated) {
    const side = sideLabel(progress.suspect);
    return wrapResult(
      {
        likelyCause: `With plugs/harness satisfactory and the fault remaining on the ${side.toLowerCase()} mag only, the ${side} magneto itself (timing, internal failure, or drive) is the likely defective unit.`,
        nextStep: `Check ${side.toLowerCase()} mag P-lead grounding and magneto-to-engine timing. If timing is out/scatter or fault follows the mag body (not the P-lead), remove and replace/overhaul the ${side.toLowerCase()} magneto per OEM data.`,
        whyThisStep: `Corpus magneto corrective path (${primary}): verify timing and isolate mag body after secondary ignition components check good.`,
        system,
        severity,
        sessionComplete: false,
        sessionMode: "squawk",
        partsThatMayBeNeeded: top?.workPerformed?.match(/p\/n[:\s]*[\w-]+/gi)?.slice(0, 3),
        matchedCase: top
          ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score }
          : undefined,
      },
      corpus,
    );
  }

  // Mag body isolated / defective concluded
  if (progress.suspect !== "unknown" && (progress.magBodyIsolated || progress.plugsHarnessOk)) {
    const side = sideLabel(progress.suspect);
    if (progress.magBodyIsolated || (progress.plugsHarnessOk && progress.hasRunupNumbers)) {
      // Only complete when isolation language present
      if (progress.magBodyIsolated) {
        return wrapResult(
          {
            likelyCause: `${side} magneto is defective (fault remains with that mag after plug/harness and/or P-lead/timing isolation). The opposite magneto is not indicated as the failed unit.`,
            nextStep: `Replace or overhaul the ${side.toLowerCase()} magneto, time both magnetos to the engine per data plate / OEM (e.g. Lycoming) procedures, then ground-run and confirm mag drops within limits on both sides.`,
            whyThisStep: `Approved magneto work pattern (${primary}): remove/replace defective mag, retime, ops-check mag drops before RTS.`,
            system,
            severity: "warning",
            sessionComplete: true,
            sessionMode: "squawk",
            resolution: `${input.tailNumber ?? top?.tailNumber ?? "Aircraft"} — ${side} magneto determined defective after mag-check isolation and follow-on inspection. Corrected by magneto replacement/overhaul and timing to OEM specs; post-maintenance mag drops within limits. ${JP3_CERT}. Informational IA guidance only — certificated mechanic retains RTS authority.`,
            partsThatMayBeNeeded: ["magneto (overhauled/new per OEM)", ...(top?.workPerformed?.match(/p\/n[:\s]*[\w-]+/gi)?.slice(0, 2) ?? [])],
            matchedCase: top
              ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score }
              : undefined,
          },
          corpus,
        );
      }
    }
  }

  return null;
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

  // Magneto L/R isolation path — must run before generic corpus replay (avoids exhaust/carb false matches)
  const magPath = magnetoIsolationResult(input, corpus, top);
  if (magPath) return magPath;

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