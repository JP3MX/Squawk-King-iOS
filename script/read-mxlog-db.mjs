import Database from "better-sqlite3";

const db = new Database("D:/JP3_MXLog_Pro_v2_Updated/troubleshooting.db", { readonly: true });
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log("TABLES:", tables.map((t) => t.name).join(", "));
for (const { name } of tables) {
  console.log(`\n=== ${name} ===`);
  const cols = db.prepare(`PRAGMA table_info(${name})`).all();
  console.log("cols:", cols.map((c) => c.name).join(", "));
  const rows = db.prepare(`SELECT * FROM ${name} LIMIT 5`).all();
  console.log(JSON.stringify(rows, null, 2));
}
db.close();