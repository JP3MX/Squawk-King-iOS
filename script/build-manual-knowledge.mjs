import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const manualsDir = path.join(__dirname, "../server/ia-agent/manuals");
const catalog = JSON.parse(fs.readFileSync(path.join(manualsDir, "manuals-catalog.json"), "utf8").replace(/^\uFEFF/, ""));

const TOPIC_MAP = [
  [/lycoming|o-320|lio-360|io-|continental|rotax|912/i, ["engine", "oil", "magneto", "compression", "tappet", "idle", "rpm"]],
  [/cessna|172|152/i, ["airframe", "cessna", "runup", "annual", "100 hour", "50 hour"]],
  [/piper|seneca|pa-34|pa34|pa28/i, ["airframe", "piper", "twin", "seminole"]],
  [/tecnam|p2006/i, ["airframe", "tecnam", "light sport"]],
  [/garmin|g1000|g5|gfc|g500|ngt-900|pma6000|efd1000/i, ["avionics", "gps", "radio", "autopilot", "transponder"]],
  [/bendix|magneto|mag o-h/i, ["ignition", "magneto", "spark", "timing"]],
  [/marvel|schebler|carb/i, ["fuel", "carburetor", "mixture"]],
  [/hartzell|prop|mpc/i, ["propeller", "prop", "nick", "dress"]],
  [/cleveland|wheel|brake|landing gear|ad2005/i, ["landing_gear", "brake", "shimmy", "oleo"]],
  [/inspection|100 hr|50 hr|annual|checklist/i, ["inspection", "annual", "100 hour", "50 hour"]],
  [/torque/i, ["torque", "hardware", "fastener"]],
  [/troubleshoot|alternator/i, ["electrical", "alternator", "charging"]],
  [/ata-chapter/i, ["reference", "ata", "chapter"]],
  [/overhaul/i, ["overhaul", "rebuild"]],
  [/vacuum|suction/i, ["vacuum", "suction", "gyro"]],
  [/\bipc\b|illustrated parts|parts catalog|parts book/i, ["ipc", "parts", "part number", "p/n", "catalog", "illustration"]],
  [/\bamm\b|maintenance manual|mmh_|service manual/i, ["maintenance", "procedure", "adjustment", "tolerance", "inspection"]],
  [/parts order|parts worksheet/i, ["parts", "order", "requisition"]],
];

function inferTopics(fileName, category) {
  const topics = new Set();
  for (const [re, words] of TOPIC_MAP) {
    if (re.test(fileName) || re.test(category)) words.forEach(w => topics.add(w));
  }
  if (category && category !== "general") topics.add(category.replace(/_/g, " "));
  return [...topics];
}

function isReadableText(raw) {
  if (!raw || raw.startsWith("# INDEX ONLY") || raw.includes("EXTRACT_FAILED")) return false;
  const trimmed = raw.trim();
  if (trimmed.length < 80) return false;
  const printable = trimmed.replace(/[^\x20-\x7E\r\n]/g, "");
  return printable.length >= 200 && printable.length / trimmed.length >= 0.5;
}

function inferAircraft(fileName) {
  const ac = [];
  if (/172|cessna/i.test(fileName)) ac.push("Cessna 172");
  if (/152/i.test(fileName)) ac.push("Cessna 152");
  if (/seneca|pa-34|pa34/i.test(fileName)) ac.push("Piper Seneca PA-34-200");
  if (/pa28|archer/i.test(fileName)) ac.push("Piper PA-28");
  if (/tecnam|p2006/i.test(fileName)) ac.push("Tecnam P2006T");
  if (/rotax|912/i.test(fileName)) ac.push("Rotax 912");
  return ac;
}

const IN_SCOPE = new Set([
  "maintenance_manual", "ipc_parts", "parts_reference", "component_manual",
  "inspection_procedure", "avionics_manual", "regulatory_reference", "reference",
]);

const knowledge = catalog.manuals
  .filter(m => m.docType !== "shop_records" && (!m.docType || IN_SCOPE.has(m.docType)))
  .map(m => {
    const textPath = path.join(manualsDir, "text", m.fileName.replace(/[^\w\-.]/g, "_") + ".txt");
    let excerpt = "";
    if (fs.existsSync(textPath)) {
      const raw = fs.readFileSync(textPath, "utf8");
      if (isReadableText(raw)) {
        const clean = raw.replace(/[^\x20-\x7E\r\n]/g, " ").replace(/\s+/g, " ").trim();
        excerpt = clean.slice(0, 3000);
      }
    }
    const docType = m.docType ?? "reference";
    const topics = inferTopics(m.fileName, m.category);
    if (docType === "ipc_parts" || docType === "parts_reference") {
      topics.push("ipc", "parts lookup", "part number");
    }
    if (docType === "maintenance_manual") topics.push("maintenance procedure");
    return {
      id: m.id,
      fileName: m.fileName,
      fullPath: m.fullPath,
      docType,
      category: m.category,
      sizeMB: m.sizeMB,
      aircraft: inferAircraft(m.fileName),
      topics,
      excerpt: excerpt || null,
      indexOnly: m.sizeMB > 50,
    };
  });

const out = {
  version: 1,
  generatedAt: new Date().toISOString(),
  total: knowledge.length,
  withExcerpt: knowledge.filter(k => k.excerpt && k.excerpt.length > 80).length,
  entries: knowledge,
};

fs.writeFileSync(path.join(manualsDir, "manual-knowledge.json"), JSON.stringify(out, null, 2));
console.log(`Wrote ${knowledge.length} entries, ${out.withExcerpt} with text excerpts`);