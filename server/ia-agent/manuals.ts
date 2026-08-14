import fs from "fs";
import path from "path";
import { MANUALS_DIR } from "./paths";

export type ManualDocType =
  | "maintenance_manual"
  | "ipc_parts"
  | "parts_reference"
  | "component_manual"
  | "inspection_procedure"
  | "avionics_manual"
  | "regulatory_reference"
  | "shop_records"
  | "reference";

export interface ManualEntry {
  id: string;
  fileName: string;
  fullPath: string;
  sizeBytes: number;
  sizeMB: number;
  docType?: ManualDocType;
  category: string;
  lastModified: string;
}

interface ManualsCatalog {
  version: number;
  manuals: ManualEntry[];
}

interface ManualKnowledgeEntry {
  id: string;
  fileName: string;
  fullPath: string;
  docType: ManualDocType;
  category: string;
  sizeMB: number;
  aircraft: string[];
  topics: string[];
  excerpt: string | null;
  indexOnly: boolean;
}

interface ManualKnowledge {
  entries: ManualKnowledgeEntry[];
}

const TEXT_DIR = path.join(MANUALS_DIR, "text");

let catalogCache: ManualsCatalog | null = null;
let knowledgeCache: ManualKnowledge | null = null;

function readJson<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadManualsCatalog(): ManualsCatalog | null {
  if (catalogCache) return catalogCache;
  catalogCache = readJson<ManualsCatalog>(path.join(MANUALS_DIR, "manuals-catalog.json"));
  return catalogCache;
}

function loadManualKnowledge(): ManualKnowledge | null {
  if (knowledgeCache) return knowledgeCache;
  knowledgeCache = readJson<ManualKnowledge>(path.join(MANUALS_DIR, "manual-knowledge.json"));
  return knowledgeCache;
}

export function listManuals(): ManualEntry[] {
  return loadManualsCatalog()?.manuals ?? [];
}

const SYSTEM_KEYWORDS: Record<string, string[]> = {
  engine: ["engine", "rough", "oil", "rpm", "mag", "magneto", "ignition", "cylinder", "tappet", "lycoming", "continental", "carb", "mixture", "start", "idle", "compression"],
  fuel: ["fuel", "carb", "mixture", "marvel", "schebler", "leak", "smell"],
  electrical: ["alternator", "battery", "ammeter", "voltage", "amp", "electrical", "charging", "bus", "circuit breaker"],
  avionics: [
    "radio", "com", "nav", "gps", "garmin", "g1000", "g5", "g500", "gfc", "transponder", "avionics",
    "mic", "antenna", "audio", "pma6000", "autopilot", "ads-b", "adsb", "mode s", "intercom", "vor",
    "ils", "waas", "ngt", "l3", "standby", "pfd", "mfd", "heading", "altimeter", "encoder",
  ],
  landing_gear: ["gear", "wheel", "brake", "shimmy", "oleo", "nose wheel", "cleveland"],
  propeller: ["prop", "propeller", "hartzell", "mccauley", "nick"],
  vacuum: ["suction", "vacuum", "gyro", "attitude"],
  airframe: ["airframe", "flap", "door", "cowling", "light", "nav light", "landing light"],
  parts: ["part", "p/n", "pn ", "serial", "ipc", "catalog", "replace", "install", "removed", "gasket", "seal", "bearing", "bracket", "antenna", "lamp", "plug", "sensor", "filter"],
};

function scoreManual(m: ManualEntry, text: string, symptom: string, aircraftType?: string): number {
  const blob = `${m.fileName} ${m.category} ${text} ${aircraftType ?? ""}`.toLowerCase();
  const sym = symptom.toLowerCase();
  let score = 0;

  for (const [system, words] of Object.entries(SYSTEM_KEYWORDS)) {
    if (words.some(w => sym.includes(w))) {
      if (m.category.includes(system) || blob.includes(system)) score += 3;
      for (const w of words) if (sym.includes(w) && blob.includes(w)) score += 2;
    }
  }

  const ac = (aircraftType ?? "").toLowerCase();
  if (ac.includes("172") || ac.includes("cessna")) {
    if (m.category.includes("cessna") || blob.includes("172") || blob.includes("cessna")) score += 4;
  }
  if (ac.includes("seneca") || ac.includes("piper") || ac.includes("pa-34")) {
    if (m.category.includes("piper") || blob.includes("seneca") || blob.includes("piper")) score += 4;
  }
  if (ac.includes("tecnam")) {
    if (m.category.includes("tecnam") || blob.includes("tecnam") || blob.includes("p2006")) score += 4;
  }

  if (sym.split(/\s+/).filter(w => w.length > 3).some(w => blob.includes(w))) score += 1;

  // Prefer OEM manuals over shop record PDFs
  if (m.category === "shop_records") score -= 2;
  if (["engine", "airframe_cessna", "ignition", "inspection_procedures", "avionics"].includes(m.category)) score += 2;
  if (m.docType === "avionics_manual") {
    if (SYSTEM_KEYWORDS.avionics.some(w => sym.includes(w))) score += 6;
    else score += 2;
  }
  if (m.docType === "regulatory_reference") score += 2;

  return score;
}

function readExtractedText(fileName: string): string {
  const safe = fileName.replace(/[^\w\-.]/g, "_") + ".txt";
  const p = path.join(TEXT_DIR, safe);
  if (!fs.existsSync(p)) return "";
  const t = fs.readFileSync(p, "utf8");
  return t.startsWith("# INDEX ONLY") ? "" : t.slice(0, 6000);
}

const IN_SCOPE_DOC_TYPES: ManualDocType[] = [
  "maintenance_manual", "ipc_parts", "parts_reference", "component_manual",
  "inspection_procedure", "avionics_manual", "regulatory_reference", "reference",
];

function scoreKnowledge(k: ManualKnowledgeEntry, symptom: string, aircraftType?: string): number {
  const sym = symptom.toLowerCase();
  const blob = `${k.fileName} ${k.docType} ${k.category} ${k.topics.join(" ")} ${k.aircraft.join(" ")} ${k.excerpt ?? ""}`.toLowerCase();

  // Relevance signal: does the actual query (symptom / aircraft type) point at this
  // document, independent of the document's own metadata? `blob` is partly built
  // FROM k.topics, so checking `blob.includes(t)` for a topic drawn from that same
  // list is always true regardless of the query — that previously let any manual
  // with a long topics list (e.g. a wheels/brakes parts catalog) outscore everything
  // else for unrelated symptoms (electrical, avionics, engine...).
  let relevance = 0;
  for (const t of k.topics) if (sym.includes(t)) relevance += 2;

  const ac = (aircraftType ?? "").toLowerCase();
  for (const a of k.aircraft) if (ac && (ac.includes(a.toLowerCase().split(" ").pop()!) || a.toLowerCase().includes(ac))) relevance += 4;

  if (sym.split(/\s+/).filter(w => w.length > 3).some(w => blob.includes(w))) relevance += 1;

  if (k.docType === "ipc_parts" || k.docType === "parts_reference") {
    if (SYSTEM_KEYWORDS.parts.some(w => sym.includes(w))) relevance += 5;
  }
  if (k.docType === "avionics_manual" && SYSTEM_KEYWORDS.avionics.some(w => sym.includes(w))) relevance += 7;

  // No topical/aircraft signal at all — do not cite this document, no matter its type.
  if (relevance === 0) return 0;

  // Once there's a genuine relevance signal, prefer higher-authority document types.
  let score = relevance;
  if (k.docType === "maintenance_manual") score += 2;
  if (k.docType === "avionics_manual") score += 1;
  if (k.docType === "regulatory_reference") score += 2;
  if (k.docType === "component_manual") score += 1;
  if (k.category.startsWith("ipc_")) score += 1;
  if (["engine", "airframe_cessna", "ignition", "inspection_procedures", "avionics"].includes(k.category)) score += 1;
  return score;
}

/** Retrieve top manual excerpts relevant to a squawk for IA context */
export function getManualContext(symptom: string, aircraftType?: string, limit = 4): string {
  const knowledge = loadManualKnowledge();
  if (knowledge?.entries?.length) {
    const ranked = knowledge.entries
      .filter(k => IN_SCOPE_DOC_TYPES.includes(k.docType))
      .map(k => ({ k, score: scoreKnowledge(k, symptom, aircraftType) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    if (ranked.length) {
      const blocks = ranked.map(r => {
        const label = `${r.k.docType}/${r.k.category}`;
        if (r.k.excerpt) return `[${label}] ${r.k.fileName}:\n${r.k.excerpt.slice(0, 2500)}`;
        if (r.k.indexOnly) return `[${label}] ${r.k.fileName} (indexed — use for P/N lookup and procedure refs: ${r.k.fullPath})`;
        return `[${label}] ${r.k.fileName} — topics: ${r.k.topics.join(", ")} | aircraft: ${r.k.aircraft.join(", ") || "GA"}`;
      });
      return `\n\nRELEVANT MANUAL KNOWLEDGE (cite manual name when recommending checks):\n${blocks.join("\n\n---\n\n")}`;
    }
  }

  const catalog = loadManualsCatalog();
  if (!catalog?.manuals?.length) return "";

  const ranked = catalog.manuals
    .filter(m => m.category !== "shop_records")
    .map(m => {
      const text = readExtractedText(m.fileName);
      return { m, text, score: scoreManual(m, text, symptom, aircraftType) };
    })
    .filter(r => r.score > 0 && (r.text.length > 50 || r.m.sizeMB > 50))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  if (!ranked.length) return "";

  const blocks = ranked.map(r => {
    if (r.text.length > 50) return `[${r.m.category}] ${r.m.fileName}:\n${r.text.slice(0, 2500)}`;
    return `[${r.m.category}] ${r.m.fileName} (large manual — cite by name: ${r.m.fileName})`;
  });

  return `\n\nRELEVANT MANUAL EXCERPTS (use for technical accuracy; cite manual when applicable):\n${blocks.join("\n\n---\n\n")}`;
}

export interface RankedManualSource {
  citation: string;
  excerpt: string;
  score: number;
  docType: ManualDocType;
  fileName: string;
}

/** Structured manual hits for corpus-authority search */
export function getRankedManualSources(
  symptom: string,
  aircraftType?: string,
  limit = 4,
): RankedManualSource[] {
  const out: RankedManualSource[] = [];
  const knowledge = loadManualKnowledge();

  if (knowledge?.entries?.length) {
    const ranked = knowledge.entries
      .filter(k => IN_SCOPE_DOC_TYPES.includes(k.docType))
      .map(k => ({ k, score: scoreKnowledge(k, symptom, aircraftType) }))
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    for (const r of ranked) {
      const docLabel =
        r.k.docType === "maintenance_manual"
          ? "Maintenance Manual"
          : r.k.docType === "avionics_manual"
            ? "Avionics Manual"
            : r.k.docType === "ipc_parts" || r.k.docType === "parts_reference"
              ? "IPC / Parts Catalog"
              : r.k.docType === "inspection_procedure"
                ? "Inspection Procedure"
                : "Technical Manual";
      out.push({
        citation: `${docLabel}: ${r.k.fileName}`,
        excerpt:
          r.k.excerpt?.slice(0, 600) ??
          `Indexed manual — topics: ${r.k.topics.join(", ") || "general"}; aircraft: ${r.k.aircraft.join(", ") || "GA"}`,
        score: r.score,
        docType: r.k.docType,
        fileName: r.k.fileName,
      });
    }
  }

  if (out.length < limit) {
    const catalog = loadManualsCatalog();
    if (catalog?.manuals?.length) {
      const ranked = catalog.manuals
        .filter(m => m.category !== "shop_records")
        .map(m => {
          const text = readExtractedText(m.fileName);
          return { m, text, score: scoreManual(m, text, symptom, aircraftType) };
        })
        .filter(r => r.score > 0 && (r.text.length > 50 || r.m.sizeMB > 50))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit - out.length);

      for (const r of ranked) {
        out.push({
          citation: `Maintenance Manual: ${r.m.fileName}`,
          excerpt: r.text.length > 50 ? r.text.slice(0, 600) : `Large manual on file — cite by name: ${r.m.fileName}`,
          score: r.score,
          docType: "maintenance_manual",
          fileName: r.m.fileName,
        });
      }
    }
  }

  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function getManualsStats() {
  const catalog = loadManualsCatalog();
  const index = readJson<{ extracted: number; failed: number }>(path.join(MANUALS_DIR, "manuals-index.json"));
  return {
    total: catalog?.manuals?.length ?? 0,
    extracted: index?.extracted ?? 0,
    categories: Array.from(new Set((catalog?.manuals ?? []).map(m => m.category))).sort(),
  };
}