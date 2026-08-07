/**
 * ATA-organized manual cross-reference catalog (reference-refs.json).
 * Used to inject chapter-scoped citations into approved-source search.
 */
import fs from "fs";
import path from "path";
import { formatAtaLabel } from "@shared/ataChapters";
import { TRAINING_DIR } from "./paths";

export interface AtaReferenceChapter {
  ata: string;
  title: string;
  references: string[];
}

export interface ReferenceRefsFile {
  version: number;
  organization?: string;
  description?: string;
  chapters: Record<string, AtaReferenceChapter>;
  /** v1 shape — legacy category buckets */
  references?: Record<string, string[]>;
}

export interface RankedAtaReference {
  ata: string;
  title: string;
  citation: string;
  score: number;
  label: string;
}

const REFS_FILE = "reference-refs.json";
let cache: ReferenceRefsFile | null = null;

function refsPath(): string {
  return path.join(TRAINING_DIR, REFS_FILE);
}

function readRefs(): ReferenceRefsFile | null {
  if (cache) return cache;
  try {
    const p = refsPath();
    if (!fs.existsSync(p)) return null;
    const raw = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "");
    cache = JSON.parse(raw) as ReferenceRefsFile;
    return cache;
  } catch {
    return null;
  }
}

/** Normalize v1 (category buckets) or v2 (ATA chapters) into chapter map */
function chaptersOf(file: ReferenceRefsFile): Record<string, AtaReferenceChapter> {
  if (file.chapters && Object.keys(file.chapters).length) return file.chapters;

  // v1 fallback: map old category names into pseudo-ATA buckets
  const legacyMap: Record<string, { ata: string; title: string }> = {
    engine: { ata: "72", title: "Engine" },
    airframe: { ata: "20", title: "Standard Practices — Airframe" },
    avionics: { ata: "34", title: "Navigation" },
    regulatory: { ata: "REG", title: "Regulatory / Airworthiness" },
    propeller: { ata: "61", title: "Propellers" },
    elt: { ata: "25", title: "Equipment / Furnishings" },
  };

  const out: Record<string, AtaReferenceChapter> = {};
  for (const [key, list] of Object.entries(file.references ?? {})) {
    const meta = legacyMap[key] ?? { ata: key, title: key };
    out[meta.ata] = {
      ata: meta.ata,
      title: meta.title,
      references: list,
    };
  }
  return out;
}

/** Extra symptom keywords → ATA chapter (beyond title word match) */
const CHAPTER_SYMPTOM_HINTS: Record<string, string[]> = {
  "72": ["engine", "cylinder", "compression", "crank", "lycoming", "rough", "rpm"],
  "74": ["mag", "magneto", "ignition", "spark", "plug", "p-lead", "timing", "fouled"],
  "79": ["oil", "filter", "pressure", "sump", "lubricat"],
  "71": ["powerplant", "cowling", "engine"],
  "28": ["fuel", "carb", "mixture", "leak", "smell", "tank", "primer"],
  "24": ["alternator", "battery", "electrical", "voltage", "charging", "bus", "breaker"],
  "32": ["gear", "wheel", "brake", "shimmy", "oleo", "strut", "tire"],
  "61": ["prop", "propeller", "nick", "governor", "spinner"],
  "34": ["gps", "nav", "transponder", "ads-b", "g5", "g1000", "pitot", "static"],
  "31": ["instrument", "g5", "display", "efis", "battery capacity"],
  "22": ["autopilot", "gfc", "servo", "flight director"],
  "23": ["radio", "com", "audio", "mic", "intercom"],
  "25": ["elt", "emergency locator", "seat"],
  "20": ["airframe", "cowling", "fastener", "sheet metal", "repair"],
  "05": ["annual", "100 hour", "100hr", "inspection"],
  "51": ["structure", "skin", "corrosion", "rivet", "patch"],
  REG: ["far", "cfr", "airworthy", "return to service", "logbook", "sign"],
};

function scoreChapter(
  chapter: AtaReferenceChapter,
  symptom: string,
  detectedAta?: string | null,
): number {
  const sym = symptom.toLowerCase();
  let score = 0;
  const ataKey = chapter.ata.padStart(2, "0");
  const detected = detectedAta ? detectedAta.padStart(2, "0") : null;

  if (detected && (chapter.ata === detected || ataKey === detected || chapter.ata === detectedAta)) {
    score += 8;
  }

  const titleWords = chapter.title.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3);
  for (const w of titleWords) if (sym.includes(w)) score += 2;

  const hints = CHAPTER_SYMPTOM_HINTS[chapter.ata] ?? CHAPTER_SYMPTOM_HINTS[ataKey] ?? [];
  for (const h of hints) if (sym.includes(h)) score += 3;

  for (const ref of chapter.references) {
    const blob = ref.toLowerCase();
    const words = sym.split(/[^a-z0-9]+/).filter(w => w.length > 3);
    for (const w of words) if (blob.includes(w)) score += 1;
  }

  return score;
}

/**
 * Rank ATA reference citations for a symptom / detected system.
 * Returns top citations with ATA labels for corpus injection.
 */
export function getRankedAtaReferences(
  symptom: string,
  limit = 4,
  detectedAta?: string | null,
): RankedAtaReference[] {
  const file = readRefs();
  if (!file) return [];

  const chapters = chaptersOf(file);
  const ranked: RankedAtaReference[] = [];

  for (const chapter of Object.values(chapters)) {
    const chScore = scoreChapter(chapter, symptom, detectedAta);
    if (chScore <= 0) continue;

    for (const ref of chapter.references) {
      const refBlob = ref.toLowerCase();
      const words = symptom
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(w => w.length > 3);
      const hitBonus = words.filter(w => refBlob.includes(w)).length;
      const score = chScore + hitBonus;
      if (score < 2) continue;

      const label =
        chapter.ata === "REG"
          ? `REG — ${chapter.title}`
          : formatAtaLabel(chapter.ata, chapter.title);

      ranked.push({
        ata: chapter.ata,
        title: chapter.title,
        citation: ref,
        score,
        label,
      });
    }
  }

  return ranked
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function getAtaReferenceStats() {
  const file = readRefs();
  const chapters = file ? chaptersOf(file) : {};
  const refCount = Object.values(chapters).reduce((n, c) => n + (c.references?.length ?? 0), 0);
  return {
    loaded: Boolean(file),
    version: file?.version ?? null,
    organization: file?.organization ?? null,
    chapterCount: Object.keys(chapters).length,
    referenceCount: refCount,
    path: refsPath(),
  };
}

export function clearReferenceCache(): void {
  cache = null;
}
