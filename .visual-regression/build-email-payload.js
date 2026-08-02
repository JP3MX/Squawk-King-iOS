import { appendFileSync, existsSync, readFileSync, writeFileSync } from "fs";

const reportPath = ".visual-regression/report.json";
if (!existsSync(reportPath)) {
  console.log("No report found — tests may have crashed before writing output.");
  process.exit(0);
}

const report = JSON.parse(readFileSync(reportPath, "utf8"));
const { summary, results } = report;

const outPath = process.env.GITHUB_OUTPUT;
const branch = process.env.GITHUB_REF_NAME || "unknown";
const sha = (process.env.GITHUB_SHA || "").slice(0, 7);
const repo = process.env.GITHUB_REPOSITORY || "";
const runId = process.env.GITHUB_RUN_ID || "";
const runUrl = `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${runId}`;

const failedPages = results.filter((r) => r.status === "fail").map((r) => r.name);
const priorityFail = results
  .filter((r) => r.status === "fail" && r.isPriority)
  .map((r) => r.name);

if (outPath) {
  appendFileSync(
    outPath,
    [
      `overall_status=${summary.overallStatus}`,
      `passed=${summary.passed}`,
      `failed=${summary.failed}`,
      `priority_failed=${summary.priorityFailed}`,
      `failed_pages=${failedPages.join(",")}`,
      `priority_fail_pages=${priorityFail.join(",")}`,
    ].join("\n") + "\n",
  );
}

const statusColor =
  summary.overallStatus === "PASS"
    ? "#22c55e"
    : summary.overallStatus === "WARN"
      ? "#f59e0b"
      : "#ef4444";
const statusEmoji =
  summary.overallStatus === "PASS"
    ? "✅"
    : summary.overallStatus === "WARN"
      ? "⚠️"
      : "🚨";

const rowsHtml = results
  .map((r) => {
    const color =
      r.status === "pass" ? "#22c55e" : r.status === "skipped" ? "#6b7280" : "#ef4444";
    const icon = r.status === "pass" ? "✅" : r.status === "skipped" ? "—" : "❌";
    const pri = r.isPriority ? " ⭐" : "";
    return [
      "<tr>",
      `<td style="padding:8px 12px;border-bottom:1px solid #1e293b;font-family:'Rajdhani',sans-serif;font-size:14px;color:#e2e8f0">${icon} ${r.name}${pri}</td>`,
      `<td style="padding:8px 12px;border-bottom:1px solid #1e293b;color:${color};font-weight:600;font-size:14px">${r.diffPercent ?? "—"}%</td>`,
      `<td style="padding:8px 12px;border-bottom:1px solid #1e293b;color:#94a3b8;font-size:13px">${r.threshold ?? "—"}%</td>`,
      `<td style="padding:8px 12px;border-bottom:1px solid #1e293b;color:${color};font-size:13px;text-transform:uppercase;font-weight:700">${r.status}</td>`,
      "</tr>",
    ].join("");
  })
  .join("");

const cockpitAlert =
  summary.priorityFailed > 0
    ? [
        '<div style="background:rgba(239,68,68,0.12);border:1px solid #ef4444;border-radius:8px;padding:16px 20px;margin:20px 0">',
        '<p style="margin:0;color:#ef4444;font-weight:700;font-size:15px">⛔ COCKPIT STYLE COMPROMISED</p>',
        '<p style="margin:8px 0 0;color:#fca5a5;font-size:14px">',
        `Priority page(s) <strong>${priorityFail.join(", ")}</strong> have drifted beyond the 0.5% threshold.<br>`,
        "This push is <strong>BLOCKED</strong> until you review the diff and explicitly approve the change.",
        "</p>",
        "</div>",
      ].join("")
    : "";

const html = [
  "<!DOCTYPE html>",
  "<html>",
  `<head><meta charset="utf-8"><title>JP3 Aviation Visual Regression — ${summary.overallStatus}</title></head>`,
  '<body style="margin:0;padding:0;background:#000810;font-family:Inter,sans-serif">',
  '  <div style="max-width:640px;margin:0 auto;padding:32px 16px">',
  '    <div style="background:#0d1117;border:1px solid rgba(240,180,41,0.3);border-radius:12px;padding:24px 28px;margin-bottom:20px">',
  '      <div style="display:flex;align-items:center;gap:12px;margin-bottom:4px">',
  `        <span style="font-size:24px">${statusEmoji}</span>`,
  '        <h1 style="margin:0;color:#f0b429;font-size:20px;font-weight:700;letter-spacing:0.05em">JP3 AVIATION</h1>',
  "      </div>",
  '      <p style="margin:0;color:#94a3b8;font-size:13px;letter-spacing:0.08em;text-transform:uppercase">Visual Regression Report</p>',
  "    </div>",
  `    <div style="background:${statusColor}22;border:1px solid ${statusColor};border-radius:8px;padding:14px 20px;margin-bottom:20px;text-align:center">`,
  `      <span style="color:${statusColor};font-size:18px;font-weight:800;letter-spacing:0.1em">${summary.overallStatus}</span>`,
  `      <span style="color:#94a3b8;font-size:14px;margin-left:16px">${summary.passed} passed · ${summary.failed} failed · ${summary.total} total</span>`,
  "    </div>",
  '    <div style="background:#101828;border-radius:8px;padding:14px 20px;margin-bottom:20px;display:flex;gap:24px">',
  `      <div><p style="margin:0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Branch</p><p style="margin:4px 0 0;color:#e2e8f0;font-size:13px;font-family:monospace">${branch}</p></div>`,
  `      <div><p style="margin:0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Commit</p><p style="margin:4px 0 0;color:#e2e8f0;font-size:13px;font-family:monospace">${sha}</p></div>`,
  '      <div><p style="margin:0;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Threshold</p><p style="margin:4px 0 0;color:#e2e8f0;font-size:13px">0.5% per page</p></div>',
  "    </div>",
  cockpitAlert,
  '    <table style="width:100%;border-collapse:collapse;background:#0d1117;border-radius:8px;overflow:hidden;margin-bottom:20px">',
  "      <thead>",
  '        <tr style="background:#101828">',
  '          <th style="padding:10px 12px;text-align:left;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Page</th>',
  '          <th style="padding:10px 12px;text-align:left;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Diff %</th>',
  '          <th style="padding:10px 12px;text-align:left;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Limit</th>',
  '          <th style="padding:10px 12px;text-align:left;color:#64748b;font-size:11px;text-transform:uppercase;letter-spacing:0.08em">Status</th>',
  "        </tr>",
  "      </thead>",
  `      <tbody>${rowsHtml}</tbody>`,
  "    </table>",
  '    <div style="text-align:center;margin-bottom:24px">',
  `      <a href="${runUrl}" style="display:inline-block;background:#f0b429;color:#000;font-weight:700;font-size:14px;padding:12px 28px;border-radius:6px;text-decoration:none;letter-spacing:0.05em">VIEW DIFF ARTIFACTS →</a>`,
  "    </div>",
  '    <p style="margin:0;text-align:center;color:#374151;font-size:11px">',
  "      JP3 Aviation Services · Visual Regression CI · ⭐ = cockpit-priority page<br>",
  '      To update gold masters after an intentional change: <code style="color:#64748b">node .visual-regression/promote-to-gold.js</code>',
  "    </p>",
  "  </div>",
  "</body>",
  "</html>",
].join("");

const emailPayload = JSON.stringify({
  personalizations: [{ to: [{ email: process.env.ALERT_EMAIL }] }],
  from: { email: "ci@jp3aviation.app", name: "JP3 Aviation CI" },
  subject: `${statusEmoji} JP3 Aviation Visual Regression — ${summary.overallStatus} (${branch} · ${sha})`,
  content: [{ type: "text/html", value: html }],
});

writeFileSync(".visual-regression/email-payload.json", emailPayload);
console.log("Email payload built. Status:", summary.overallStatus);