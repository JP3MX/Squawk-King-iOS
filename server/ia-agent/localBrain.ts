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

/**
 * Scan `work` for every sentence matching any of `patterns`, then return the one
 * whose words overlap most with `symptom` — not just whichever pattern/sentence
 * happens to appear first. A record covering a multi-item inspection (e.g. a
 * 50/100hr entry) often contains several "inspected X..." sentences; grabbing
 * the first one regardless of relevance produced cross-system recommendations
 * (e.g. a nav-light squawk being told to inspect the fuel vent system).
 */
function pickBestSentence(work: string, patterns: RegExp[], symptom: string): string | null {
  const symWords = new Set(
    symptom.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3),
  );

  const candidates: string[] = [];
  for (const re of patterns) {
    const flags = re.flags.includes("g") ? re.flags : re.flags + "g";
    const globalRe = new RegExp(re.source, flags);
    let m: RegExpExecArray | null;
    let guard = 0;
    while ((m = globalRe.exec(work)) && guard < 25) {
      candidates.push(m[0].trim());
      guard++;
      if (m[0].length === 0) globalRe.lastIndex++;
    }
  }
  if (!candidates.length) return null;
  if (!symWords.size) return candidates[0];

  let best = candidates[0];
  let bestScore = -1;
  for (const c of candidates) {
    const cLower = c.toLowerCase();
    let score = 0;
    for (const w of symWords) if (cLower.includes(w)) score++;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

function extractInspectStep(work: string, symptom = ""): string | null {
  const inspectPatterns = [
    /inspected[^.]{10,180}\./i,
    /checked[^.]{10,180}\./i,
    /verified[^.]{10,180}\./i,
    /assured[^.]{10,180}\./i,
    /cleaned[^.]{10,180}\./i,
    /measured[^.]{10,180}\./i,
    /attempted to duplicate[^.]{5,120}\./i,
  ];
  // Deliberately no "pilot report[^.]{10,200}\." pattern here — matching it just
  // echoes the pilot's own complaint back as the "next step" (non-actionable).
  return pickBestSentence(work, inspectPatterns, symptom);
}

function extractRepairStep(work: string, symptom = ""): string | null {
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
  return pickBestSentence(work, repairPatterns, symptom);
}

function extractInspectionStep(work: string, symptom = ""): string | null {
  const patterns = [
    /accomplished[^.]{10,200}\./i,
    /completed[^.]{10,200}inspection[^.]{0,80}\./i,
    /inspected[^.]{10,200}\./i,
    /leak check satisfactory[^.]{0,40}\./i,
    /torqued[^.]{10,160}\./i,
  ];
  return pickBestSentence(work, patterns, symptom);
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

/** Dead / discharged aircraft battery isolation (ATA 24). */
function isBatterySymptom(text: string): boolean {
  const t = text.toLowerCase();
  // Don't steal magneto or pure ELT paths
  if (isMagnetoSymptom(t) && !/\bbatter(?:y|ies)\b/.test(t)) return false;
  if (/\belt\b/.test(t) && !/\b(main|aircraft|ship'?s?)\s+batter/i.test(t) && !/\bdead\s+batter/i.test(t)) {
    return false;
  }
  return (
    /\b(dead|discharged|weak|failed)\s+batter(?:y|ies)\b/.test(t) ||
    (/\bbatter(?:y|ies)\b/.test(t) &&
      /\b(won'?t start|will not start|no start|starter|low voltage|won'?t crank|no crank|master)\b/.test(t)) ||
    (/\b(won'?t start|will not start|no crank|won'?t crank)\b/.test(t) &&
      /\b(voltage|volt|battery|electrical)\b/.test(t))
  );
}

function parseBatteryProgress(history: { role: string; content: string }[], symptom: string): {
  hasVoltageReading: boolean;
  lowVoltage: boolean;
  terminalsOk: boolean;
  loadTestFailed: boolean;
  batteryCondemned: boolean;
  chargingSystemSuspect: boolean;
} {
  const mechanicText = history
    .filter(t => t.role === "mechanic")
    .map(t => t.content)
    .join("\n");
  const all = `${symptom}\n${mechanicText}`.toLowerCase();

  const voltMatch = mechanicText.match(/\b(\d{1,2}(?:\.\d+)?)\s*v(?:olts?)?\b/i);
  const volts = voltMatch ? Number(voltMatch[1]) : null;
  const hasVoltageReading = volts != null || /\bvoltage\b/i.test(mechanicText);
  // 12V aircraft: static below ~12.0 is low; 24V systems below ~24
  const lowVoltage =
    (volts != null && volts < 12.0) ||
    /\b(low voltage|discharged|dead battery|flat battery|10\.\d\s*v|11\.\d\s*v)\b/i.test(all);

  const terminalsOk =
    /\b(terminal|terminals|cable|cables|connection)\b/i.test(mechanicText) &&
    /\b(clean|tight|ok|good|secure|no corrosion)\b/i.test(mechanicText);

  const loadTestFailed =
    /\b(load\s*test|capacity|fails load|failed load|collapses|under load)\b/i.test(mechanicText) &&
    /\b(fail|failed|collapse|below|dead|weak|no capacity)\b/i.test(mechanicText);

  const batteryCondemned =
    /\b(battery is dead|dead battery|failed capacity|replace(?:ment)? battery|battery failed|condemn(?:ed)?(?:\s+the)?\s+battery|battery (?:is )?defective)\b/i.test(
      mechanicText,
    ) || loadTestFailed;

  const chargingSystemSuspect =
    /\b(alternator|regulator|charging)\b/i.test(mechanicText) &&
    /\b(inop|failed|not charging|over.?volt|under.?volt|no output)\b/i.test(mechanicText);

  return {
    hasVoltageReading,
    lowVoltage: !!lowVoltage,
    terminalsOk,
    loadTestFailed,
    batteryCondemned,
    chargingSystemSuspect,
  };
}

function batteryIsolationResult(
  input: LocalAnalyzeInput,
  corpus: CorpusSearchResult,
  top: RankedPalmasCase | undefined,
): LocalAnalyzeResult | null {
  const history = input.history ?? [];
  const searchQuery = buildSearchQuery(input.symptom, history);
  if (!isBatterySymptom(searchQuery)) return null;

  const p = parseBatteryProgress(history, input.symptom);
  const system = "ATA 24 — Electrical Power";
  const severity = detectSeverity(searchQuery);
  const primary =
    top && top.score >= 15
      ? `${top.tailNumber} (${top.aircraftType ?? "aircraft"}) — approved battery/electrical work log`
      : (corpus.primarySource?.citation ?? "approved electrical/battery corpus");

  // Step 1 — measure static voltage / confirm dead battery hypothesis
  if (!p.hasVoltageReading) {
    return wrapResult(
      {
        likelyCause: `No-start / low electrical power with a suspected dead battery is typically a discharged or failed main aircraft battery, open battery path, or (less often) starter circuit — confirm battery state of charge before condemning the starter (per ${primary}).`,
        nextStep:
          "Measure main battery open-circuit voltage at the battery terminals (master OFF). Note terminal condition (corrosion/loose). Then master ON and note bus voltage.",
        whyThisStep:
          "JP3 methodology: verify the energy source first. Voltage and connection integrity separate a dead battery from starter/contactor faults.",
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

  // Step 2 — low voltage found; check connections / load capability
  if (p.lowVoltage && !p.loadTestFailed && !p.batteryCondemned) {
    return wrapResult(
      {
        likelyCause: `Low battery voltage supports a discharged or failed main battery as the primary cause of no-start / weak electrical power. Secure connections must be verified, then capacity confirmed under load.`,
        nextStep:
          "Clean/secure battery terminals and main ground/positive cables if needed, then perform a battery load/capacity test (or attempt controlled start load while monitoring voltage). Do not replace the starter until the battery passes a load test.",
        whyThisStep: `Low static voltage (${primary} electrical troubleshooting pattern) points to battery state of charge/capacity before starter R&R.`,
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

  // Step 3 — load test failed / battery condemned
  if (p.batteryCondemned || p.loadTestFailed) {
    return wrapResult(
      {
        likelyCause: `Main aircraft battery is dead/failed (failed load/capacity or confirmed discharged beyond serviceable limits). This is the defective unit causing no-start / low voltage — not the opposite of a serviceable battery.`,
        nextStep:
          "Replace the main aircraft battery with a serviceable unit (charge new/serviced battery as required), verify secure terminals/grounds, then ops-check master power, starter engagement, and charging indication after start.",
        whyThisStep: `Approved battery corrective path (${primary}): remove/replace main battery when load test fails, then verify electrical system ops.`,
        system,
        severity: "warning",
        sessionComplete: true,
        sessionMode: "squawk",
        resolution: `${input.tailNumber ?? top?.tailNumber ?? "Aircraft"} — main battery determined dead/failed after voltage and load/capacity checks. Replaced main aircraft battery; terminals secured; electrical/start ops check satisfactory. ${JP3_CERT}. Informational IA guidance only — certificated mechanic retains RTS authority.`,
        partsThatMayBeNeeded: [
          "main aircraft battery (serviceable/new per OEM)",
          ...(top?.workPerformed?.match(/p\/n[:\s]*[\w-]+/gi)?.slice(0, 2) ?? []),
        ],
        matchedCase: top
          ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score }
          : undefined,
      },
      corpus,
    );
  }

  // Voltage OK path — not a dead battery
  if (p.hasVoltageReading && !p.lowVoltage) {
    return wrapResult(
      {
        likelyCause:
          "Battery open-circuit voltage is not in the dead/discharged range — investigate starter contactor, starter motor, master/battery switch, or wiring rather than condemning the battery.",
        nextStep:
          "With known-good voltage, check battery master/relay, starter contactor click/power at starter, and cable voltage drop during crank attempt.",
        whyThisStep:
          "If the battery measures serviceable, the no-start is likely downstream of the battery (control or starter circuit).",
        system,
        severity: "warning",
        sessionComplete: false,
        sessionMode: "squawk",
        matchedCase: top
          ? { tailNumber: top.tailNumber, aircraftType: top.aircraftType, score: top.score }
          : undefined,
      },
      corpus,
    );
  }

  return null;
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
  const inspect = extractInspectStep(top.workPerformed, symptom);
  const repair = extractRepairStep(top.workPerformed, symptom);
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
  const step = extractInspectionStep(top.workPerformed, symptom);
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

  // System isolation paths — before generic corpus replay (avoids wrong-system false matches)
  const magPath = magnetoIsolationResult(input, corpus, top);
  if (magPath) return magPath;
  const battPath = batteryIsolationResult(input, corpus, top);
  if (battPath) return battPath;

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
      const repair = extractRepairStep(top.workPerformed, input.symptom);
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