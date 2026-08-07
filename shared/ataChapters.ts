/**
 * ATA iSpec 2200 chapter codes used across Squawk King IA.
 * Systems, references, and diagnostic "system" fields organize by these codes.
 */

export interface AtaChapter {
  /** Two-digit ATA chapter, e.g. "28" */
  code: string;
  /** Short display title */
  title: string;
  /** Full label: "ATA 28 — Fuel" */
  label: string;
  /** Keywords for symptom / text matching */
  keywords: string[];
  /** Hex color for 3D overlay highlight */
  color: number;
}

/** GA-relevant ATA chapters used in the cockpit system strip and diagnostics */
export const ATA_SYSTEMS: AtaChapter[] = [
  {
    code: "28",
    title: "Fuel",
    label: "ATA 28 — Fuel",
    keywords: ["fuel", "carb", "mixture", "leak", "smell", "vapor", "tank", "strainer", "primer"],
    color: 0xffab00,
  },
  {
    code: "74",
    title: "Ignition",
    label: "ATA 74 — Ignition",
    keywords: ["mag", "magneto", "ignition", "spark", "plug", "p-lead", "harness", "timing", "fouled"],
    color: 0x00e676,
  },
  {
    code: "24",
    title: "Electrical Power",
    label: "ATA 24 — Electrical Power",
    keywords: ["alternator", "battery", "ammeter", "voltage", "charging", "bus", "circuit", "breaker", "electrical", "wiring"],
    color: 0x00a8ff,
  },
  {
    code: "32",
    title: "Landing Gear",
    label: "ATA 32 — Landing Gear",
    keywords: ["gear", "wheel", "brake", "shimmy", "oleo", "strut", "tire", "caliper"],
    color: 0xe8edf5,
  },
  {
    code: "27",
    title: "Flight Controls",
    label: "ATA 27 — Flight Controls",
    keywords: ["flap", "aileron", "rudder", "elevator", "control", "cable", "trim", "linkage"],
    color: 0x00e5ff,
  },
  {
    code: "71",
    title: "Power Plant",
    label: "ATA 71 — Power Plant",
    keywords: ["engine", "powerplant", "power plant", "cowling", "rough", "oil", "rpm", "cylinder", "compression", "cht", "egt", "idle", "start", "sump"],
    color: 0xff6b35,
  },
  {
    code: "61",
    title: "Propellers",
    label: "ATA 61 — Propellers",
    keywords: ["prop", "propeller", "nick", "governor", "gov", "spinner"],
    color: 0x00a8ff,
  },
  {
    code: "34",
    title: "Navigation",
    label: "ATA 34 — Navigation",
    keywords: ["pitot", "static", "gps", "nav", "transponder", "ads-b", "g5", "g1000", "pfd", "mfd", "attitude", "heading"],
    color: 0x7ec8f0,
  },
  {
    code: "37",
    title: "Vacuum",
    label: "ATA 37 — Vacuum",
    keywords: ["suction", "vacuum", "gyro", "vacuum pump", "instrument air"],
    color: 0xa855f7,
  },
];

/** Additional ATA chapters used only for reference catalog organization (not in system strip) */
export const ATA_REFERENCE_CHAPTERS: Record<
  string,
  { code: string; title: string; keywords: string[] }
> = {
  "05": {
    code: "05",
    title: "Time Limits / Maintenance Checks",
    keywords: ["annual", "100 hour", "100hr", "inspection", "time limit", "maintenance check"],
  },
  "20": {
    code: "20",
    title: "Standard Practices — Airframe",
    keywords: ["airframe", "standard practices", "hardware", "torque", "repair", "sheet metal"],
  },
  "22": {
    code: "22",
    title: "Auto Flight",
    keywords: ["autopilot", "auto flight", "gfc", "servo", "flight director"],
  },
  "23": {
    code: "23",
    title: "Communications",
    keywords: ["radio", "com", "audio", "mic", "intercom", "pma", "communication"],
  },
  "25": {
    code: "25",
    title: "Equipment / Furnishings",
    keywords: ["elt", "emergency locator", "seat", "cabin", "furnishings"],
  },
  "31": {
    code: "31",
    title: "Indicating / Recording Systems",
    keywords: ["instrument", "indicating", "recording", "efis", "display"],
  },
  "51": {
    code: "51",
    title: "Standard Practices — Structures",
    keywords: ["structure", "skin", "rivet", "corrosion", "patch", "metal"],
  },
  "72": {
    code: "72",
    title: "Engine",
    keywords: ["engine", "lycoming", "continental", "overhaul", "cylinder", "crank", "break-in", "compression"],
  },
  "73": {
    code: "73",
    title: "Engine Fuel & Control",
    keywords: ["fuel control", "injector", "carburetor", "mixture control"],
  },
  "79": {
    code: "79",
    title: "Oil",
    keywords: ["oil", "filter", "pressure", "sump", "lubrication"],
  },
  "91": {
    code: "91",
    title: "Charts",
    keywords: ["chart", "diagram", "schematic"],
  },
};

export function formatAtaLabel(code: string, title: string): string {
  return `ATA ${code} — ${title}`;
}

/** Detect best-matching ATA system from free text (squawk / symptom). */
export function detectAtaSystem(text: string): AtaChapter {
  const sym = text.toLowerCase();
  let best = ATA_SYSTEMS.find(s => s.code === "71") ?? ATA_SYSTEMS[0];
  let bestScore = 0;

  for (const chapter of ATA_SYSTEMS) {
    const score = chapter.keywords.filter(w => sym.includes(w)).length;
    if (score > bestScore) {
      bestScore = score;
      best = chapter;
    }
  }

  // Prefer airframe-adjacent default when nothing matched strongly
  if (bestScore === 0) {
    return {
      code: "20",
      title: "Standard Practices — Airframe",
      label: formatAtaLabel("20", "Standard Practices — Airframe"),
      keywords: ATA_REFERENCE_CHAPTERS["20"]?.keywords ?? [],
      color: 0x9baab3,
    };
  }

  return best;
}

/**
 * Normalize a selected system string (legacy name or ATA label) to an ATA code.
 * Returns null if unrecognized.
 */
export function resolveAtaCode(system: string | null | undefined): string | null {
  if (!system) return null;
  const s = system.trim();
  if (!s || s === "All Systems" || s === "FULL AIRFRAME") return null;

  const ataMatch = s.match(/\bATA\s*0?(\d{1,2})\b/i) || s.match(/^0?(\d{2})\b/);
  if (ataMatch) return ataMatch[1].padStart(2, "0");

  const lower = s.toLowerCase();
  for (const ch of ATA_SYSTEMS) {
    if (lower.includes(ch.title.toLowerCase())) return ch.code;
    if (ch.keywords.some(k => k.length > 3 && lower.includes(k))) return ch.code;
  }

  // Legacy full names from older UI
  const legacy: Record<string, string> = {
    "fuel system": "28",
    "ignition system": "74",
    "electrical system": "24",
    "landing gear": "32",
    "flight controls": "27",
    "engine / powerplant": "71",
    "engine/powerplant": "71",
    propeller: "61",
    "pitot-static": "34",
    "vacuum / gyros": "37",
    "vacuum/gyros": "37",
    engine: "71",
    fuel: "28",
    avionics: "34",
    electrical: "24",
    airframe: "20",
    vacuum: "37",
    landing_gear: "32",
  };
  return legacy[lower] ?? null;
}

export function ataChapterByCode(code: string): AtaChapter | undefined {
  const padded = code.padStart(2, "0");
  const fromSystems = ATA_SYSTEMS.find(c => c.code === padded);
  if (fromSystems) return fromSystems;
  const ref = ATA_REFERENCE_CHAPTERS[padded];
  if (!ref) return undefined;
  return {
    code: ref.code,
    title: ref.title,
    label: formatAtaLabel(ref.code, ref.title),
    keywords: ref.keywords,
    color: 0x9baab3,
  };
}

/** True if selectedSystem refers to this ATA code (supports legacy names). */
export function systemMatchesAta(selectedSystem: string | null | undefined, code: string): boolean {
  const resolved = resolveAtaCode(selectedSystem);
  return resolved === code.padStart(2, "0");
}
