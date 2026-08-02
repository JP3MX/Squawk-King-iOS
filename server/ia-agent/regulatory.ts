import fs from "fs";
import path from "path";
import { REGULATORY_DIR } from "./paths";

interface ACChapter {
  number: number;
  title: string;
  topics: string[];
  keywords: string[];
  jp3Citations?: string;
}

interface AC4313 {
  document: string;
  title: string;
  faaUrl: string;
  pdfUrl: string;
  description: string;
  jp3Usage: string[];
  chapters: ACChapter[];
  commonPractices: string[];
}

interface FARSection {
  section: string;
  title: string;
  keywords: string[];
  ecfrUrl: string;
  note?: string;
  subsections?: { subsection: string; title: string; keywords: string[]; jp3Usage?: string }[];
}

interface FARPart {
  part: number;
  title: string;
  ecfrUrl: string;
  sections: FARSection[];
  appendices?: { appendix: string; title: string; keywords: string[]; ecfrUrl: string; jp3Usage?: string }[];
}

interface FARReference {
  ecfrBase: string;
  faaRegulationsUrl: string;
  parts: FARPart[];
  squawkToFar: Record<string, string[]>;
}

const REG_DIR = REGULATORY_DIR;

let acCache: AC4313 | null = null;
let farCache: FARReference | null = null;

function readJson<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function loadAC4313(): AC4313 | null {
  if (acCache) return acCache;
  acCache = readJson<AC4313>(path.join(REG_DIR, "ac-43-13-1b.json"));
  return acCache;
}

function loadFARReference(): FARReference | null {
  if (farCache) return farCache;
  farCache = readJson<FARReference>(path.join(REG_DIR, "far-reference.json"));
  return farCache;
}

const MIN_REGULATORY_SCORE = 2;

const REGULATORY_KEYWORDS: Record<string, string[]> = {
  inspection: ["100 hour", "100hr", "annual", "inspection", "elt", "checklist", "appendix d"],
  elt: ["elt", "emergency locator", "ack", "self-test", "406"],
  electrical: ["electrical", "alternator", "battery", "bus", "circuit breaker", "voltage", "wiring", "ground"],
  avionics: ["radio", "com", "nav", "gps", "garmin", "g5", "g1000", "transponder", "avionics", "mic", "antenna", "audio"],
  airframe: ["cowling", "fastener", "camloc", "baffle", "patch", "sheet metal", "flap", "door", "light", "nut plate"],
  propeller: ["prop", "propeller", "nick", "dress"],
  logbook: ["logbook", "sign off", "return to service", "record", "entry"],
  inop: ["inop", "inoperative", "deferred", "placard"],
};

function scoreACChapter(ch: ACChapter, sym: string): number {
  let score = 0;
  for (const kw of ch.keywords) if (sym.includes(kw)) score += 3;
  for (const t of ch.topics) {
    const words = t.toLowerCase().split(/\s+/);
    if (words.some(w => w.length > 3 && sym.includes(w))) score += 2;
  }
  return score;
}

function scoreFARSection(sec: FARSection, sym: string): number {
  let score = 0;
  for (const kw of sec.keywords) if (sym.includes(kw)) score += 2;
  const secNum = sec.section.replace(/\./g, "");
  if (sym.includes(sec.section) || sym.includes(secNum)) score += 5;
  for (const sub of sec.subsections ?? []) {
    for (const kw of sub.keywords) if (sym.includes(kw)) score += 3;
    if (sym.includes(sub.subsection.replace(/\./g, ""))) score += 5;
  }
  return score;
}

/** Retrieve AC 43.13-1B and FAR context relevant to a squawk */
export function getRegulatoryContext(symptom: string, limit = 3): string {
  const sym = symptom.toLowerCase();
  const ac = loadAC4313();
  const far = loadFARReference();
  if (!ac && !far) return "";

  const blocks: string[] = [];

  // Always include baseline regulatory fluency header
  blocks.push(
    `REGULATORY BASELINE: You must be fluent in AC 43.13-1B (${ac?.faaUrl ?? "FAA AC 43.13-1B"}) and 14 CFR Parts 43, 91, and 65 (${far?.faaRegulationsUrl ?? "ecfr.gov"}). Cite specific chapter/section when recommending checks or sign-off language.`
  );

  // AC 43.13-1B chapters
  if (ac?.chapters?.length) {
    const ranked = ac.chapters
      .map(ch => ({ ch, score: scoreACChapter(ch, sym) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    if (ranked.length) {
      const chBlocks = ranked.map(r =>
        `AC 43.13-1B Ch ${r.ch.number} — ${r.ch.title}: ${r.ch.topics.slice(0, 4).join("; ")}${r.ch.jp3Citations ? ` (${r.ch.jp3Citations})` : ""}`
      );
      blocks.push(`RELEVANT AC 43.13-1B:\n${chBlocks.join("\n")}`);
    } else if (sym.length > 0) {
      blocks.push(`AC 43.13-1B: Ch 4 (metal/wiring), Ch 7 (hardware), Ch 8 (electrical) are [REDACTED MECHANIC]'s most-cited chapters for general GA work.`);
    }
  }

  // FAR sections
  if (far?.parts?.length) {
    const farHits: { label: string; url: string; score: number }[] = [];

    for (const part of far.parts) {
      for (const sec of part.sections) {
        const score = scoreFARSection(sec, sym);
        if (score > 0) {
          farHits.push({
            label: `14 CFR ${sec.section} — ${sec.title}`,
            url: sec.ecfrUrl,
            score,
          });
        }
        for (const sub of sec.subsections ?? []) {
          let subScore = 0;
          for (const kw of sub.keywords) if (sym.includes(kw)) subScore += 3;
          if (subScore > 0) {
            farHits.push({
              label: `${sub.subsection} — ${sub.title}${sub.jp3Usage ? ` (${sub.jp3Usage})` : ""}`,
              url: sec.ecfrUrl,
              score: subScore + 2,
            });
          }
        }
      }
      for (const app of part.appendices ?? []) {
        let appScore = 0;
        for (const kw of app.keywords) if (sym.includes(kw)) appScore += 2;
        if (appScore > 0) {
          farHits.push({
            label: `14 CFR Part ${part.part} Appendix ${app.appendix} — ${app.title}`,
            url: app.ecfrUrl,
            score: appScore + 3,
          });
        }
      }
    }

    // Squawk-to-FAR mapping
    for (const [category, refs] of Object.entries(far.squawkToFar ?? {})) {
      const catWords = REGULATORY_KEYWORDS[category] ?? [];
      if (catWords.some(w => sym.includes(w))) {
        farHits.push({
          label: `Applicable FAR refs for ${category}: ${refs.join(", ")}`,
          url: far.ecfrBase,
          score: 4,
        });
      }
    }

    const topFar = farHits
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    if (topFar.length) {
      blocks.push(`RELEVANT FAR SECTIONS:\n${topFar.map(f => `${f.label} — ${f.url}`).join("\n")}`);
    }
  }

  if (ac?.commonPractices?.length && blocks.length <= 2) {
    blocks.push(`AC 43.13-1B practices: ${ac.commonPractices.slice(0, 3).join(" | ")}`);
  }

  return blocks.length ? `\n\n${blocks.join("\n\n")}` : "";
}

export interface RankedRegulatorySource {
  citation: string;
  excerpt: string;
  score: number;
  url?: string;
}

/** Structured FAA / regulatory hits for corpus-authority search */
export function getRankedRegulatorySources(symptom: string, limit = 4): RankedRegulatorySource[] {
  const sym = symptom.toLowerCase();
  const ac = loadAC4313();
  const far = loadFARReference();
  const hits: RankedRegulatorySource[] = [];

  if (ac?.chapters?.length) {
    for (const ch of ac.chapters) {
      const score = scoreACChapter(ch, sym);
      if (score >= MIN_REGULATORY_SCORE) {
        hits.push({
          citation: `AC 43.13-1B Ch ${ch.number} — ${ch.title}`,
          excerpt: `${ch.topics.slice(0, 4).join("; ")}${ch.jp3Citations ? ` (${ch.jp3Citations})` : ""}`,
          score,
          url: ac.faaUrl,
        });
      }
    }
  }

  if (far?.parts?.length) {
    for (const part of far.parts) {
      for (const sec of part.sections) {
        const score = scoreFARSection(sec, sym);
        if (score >= MIN_REGULATORY_SCORE) {
          hits.push({
            citation: `14 CFR ${sec.section} — ${sec.title}`,
            excerpt: sec.note ?? sec.title,
            score,
            url: sec.ecfrUrl,
          });
        }
        for (const sub of sec.subsections ?? []) {
          let subScore = 0;
          for (const kw of sub.keywords) if (sym.includes(kw)) subScore += 3;
          if (subScore >= MIN_REGULATORY_SCORE) {
            hits.push({
              citation: `${sub.subsection} — ${sub.title}`,
              excerpt: sub.jp3Usage ?? sub.title,
              score: subScore + 2,
              url: sec.ecfrUrl,
            });
          }
        }
      }
      for (const app of part.appendices ?? []) {
        let appScore = 0;
        for (const kw of app.keywords) if (sym.includes(kw)) appScore += 2;
        if (appScore >= MIN_REGULATORY_SCORE) {
          hits.push({
            citation: `14 CFR Part ${part.part} Appendix ${app.appendix} — ${app.title}`,
            excerpt: app.jp3Usage ?? app.title,
            score: appScore + 3,
            url: app.ecfrUrl,
          });
        }
      }
    }

    for (const [category, refs] of Object.entries(far.squawkToFar ?? {})) {
      const catWords = REGULATORY_KEYWORDS[category] ?? [];
      if (catWords.some(w => sym.includes(w))) {
        hits.push({
          citation: `FAA guidance mapping (${category})`,
          excerpt: refs.join(", "),
          score: 4,
          url: far.ecfrBase,
        });
      }
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function getRegulatoryStats() {
  const ac = loadAC4313();
  const far = loadFARReference();
  return {
    acChapters: ac?.chapters?.length ?? 0,
    farParts: far?.parts?.length ?? 0,
    acUrl: ac?.faaUrl,
    ecfrBase: far?.ecfrBase,
  };
}