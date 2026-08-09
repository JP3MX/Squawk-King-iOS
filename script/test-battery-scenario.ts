/**
 * Dead-battery isolation scenario — must identify main battery as failed unit.
 * Run: npx tsx script/test-battery-scenario.ts
 */
import { analyzeLocally } from "../server/ia-agent/localBrain";
import { rankPalmasCases } from "../server/ia-agent/agent";

const symptom =
  "Aircraft will not start. Master on, no starter engagement, low voltage indications. Suspect dead battery.";

function show(step: number, label: string, ai: ReturnType<typeof analyzeLocally>) {
  console.log(`\n======== STEP ${step}: ${label} ========`);
  console.log("likelyCause:", ai.likelyCause);
  console.log("nextStep   :", ai.nextStep);
  console.log("system     :", ai.system);
  console.log("complete   :", ai.sessionComplete);
  if (ai.resolution) console.log("resolution :", ai.resolution.slice(0, 220));
  return `${ai.likelyCause} ${ai.nextStep} ${ai.resolution ?? ""}`.toLowerCase();
}

const ranked = rankPalmasCases(
  "dead battery will not start low voltage main battery discharged",
  "Cessna 172",
  6,
  "squawk",
);
console.log("TOP RANKED CASES:");
for (const r of ranked) {
  console.log(
    `  score=${r.score} tail=${r.tailNumber} ${((r as any).workOrderName ?? r.squawk ?? "").toString()}`.slice(
      0,
      120,
    ),
  );
}

const history: { role: "ai" | "mechanic"; content: string }[] = [];

const ai1 = analyzeLocally({
  symptom,
  tailNumber: "N12345",
  aircraftType: "Cessna 172",
  history: [],
});
const b1 = show(1, "Initial no-start / suspect dead battery", ai1);
history.push({ role: "ai", content: `${ai1.likelyCause} → ${ai1.nextStep}` });

const f2 =
  "Checked battery voltage: 10.8 V static (should be ~12.6). Terminals clean and tight. Master switch ON voltage drops further under load attempt. Alternator offline as expected with engine not running.";
history.push({ role: "mechanic", content: f2 });
const ai2 = analyzeLocally({
  symptom,
  tailNumber: "N12345",
  aircraftType: "Cessna 172",
  history,
});
const b2 = show(2, "Voltage 10.8V, terminals OK", ai2);
history.push({ role: "ai", content: `${ai2.likelyCause} → ${ai2.nextStep}` });

const f3 =
  "Load-tested battery: fails load test, voltage collapses below 9 V under load. Starter contactor clicks weakly. No evidence of parasitic drain short after overnight open-circuit. Battery is dead/failed capacity.";
history.push({ role: "mechanic", content: f3 });
const ai3 = analyzeLocally({
  symptom,
  tailNumber: "N12345",
  aircraftType: "Cessna 172",
  history,
});
const b3 = show(3, "Load test fail — battery condemned", ai3);

const all = `${b1} ${b2} ${b3}`;
const fail: string[] = [];

if (/exhaust|magneto|mag drop|elt battery|aspen/i.test(all) && !/main (aircraft )?battery/i.test(all)) {
  fail.push("Wrong system path (not main battery)");
}
if (!/batter/i.test(all)) fail.push("Never mentioned battery");
if (!/24|electrical|battery|voltage/i.test(b1 + b2 + b3)) fail.push("Not on electrical/battery path");
if (!/voltage|measure|volt/i.test(b1)) fail.push("Step1 did not ask to measure battery voltage");
if (!/batter/i.test(b2) || !/load|capacity|terminal/i.test(b2)) {
  fail.push("Step2 did not pursue battery capacity/terminals after low voltage");
}
if (!/dead|failed|replace/i.test(b3) || !/batter/i.test(b3)) {
  fail.push("Final step did not conclude main battery dead/failed and replace");
}
if (/starter motor is (dead|failed|defective)/i.test(b3) && !/battery/i.test(b3)) {
  fail.push("Final blamed starter instead of battery");
}
if (!ai3.sessionComplete) fail.push("Session did not complete after battery condemned");

if (fail.length) {
  console.log("\nRESULT: FAIL");
  fail.forEach(f => console.log(" -", f));
  process.exit(1);
}

console.log("\nRESULT: PASS — correctly isolates main aircraft battery as dead/failed");
