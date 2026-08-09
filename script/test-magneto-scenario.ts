import { analyzeLocally } from "../server/ia-agent/localBrain";
import { rankPalmasCases } from "../server/ia-agent/agent";

const symptom =
  "Cessna 172 run-up: engine rough on magneto check. Excessive RPM drop on one mag, other mag normal. Need to identify which magneto is faulty/defective.";

function show(step: number, label: string, ai: ReturnType<typeof analyzeLocally>) {
  console.log(`\n======== STEP ${step}: ${label} ========`);
  console.log("likelyCause:", ai.likelyCause);
  console.log("nextStep   :", ai.nextStep);
  console.log("system     :", ai.system);
  console.log("complete   :", ai.sessionComplete);
  if (ai.resolution) console.log("resolution :", ai.resolution.slice(0, 200));
  return `${ai.likelyCause} ${ai.nextStep} ${ai.resolution ?? ""}`.toLowerCase();
}

// Ranking smoke test
const ranked = rankPalmasCases(
  "Left mag drop excessive on run-up. Rough on left magneto. Right magneto normal.",
  "Cessna 172",
  5,
  "squawk",
);
console.log("TOP RANKED CASES:");
for (const r of ranked) {
  console.log(`  score=${r.score} tail=${r.tailNumber} ${(r as any).workOrderName ?? r.squawk ?? ""}`.slice(0, 120));
}

const history: { role: "ai" | "mechanic"; content: string }[] = [];

const ai1 = analyzeLocally({ symptom, tailNumber: "N12345", aircraftType: "Cessna 172", history: [] });
const b1 = show(1, "Initial squawk", ai1);
history.push({ role: "ai", content: `${ai1.likelyCause} → ${ai1.nextStep}` });

const f2 =
  "Performed mag check at 1700 RPM per POH. BOTH mags: smooth. LEFT mag only: RPM drop 225, runs rough. RIGHT mag only: RPM drop 75, smooth. Mixture and throttle normal. No other anomalies.";
history.push({ role: "mechanic", content: f2 });
const ai2 = analyzeLocally({ symptom, tailNumber: "N12345", aircraftType: "Cessna 172", history });
const b2 = show(2, "After mag check L225/R75", ai2);
history.push({ role: "ai", content: `${ai2.likelyCause} → ${ai2.nextStep}` });

const f3 =
  "Inspected top spark plugs on left mag side. Plugs clean, normal color, gap OK. Harness lead resistance within limits. No cracked insulators. Still has 225 RPM rough drop on LEFT mag only.";
history.push({ role: "mechanic", content: f3 });
const ai3 = analyzeLocally({ symptom, tailNumber: "N12345", aircraftType: "Cessna 172", history });
const b3 = show(3, "Plugs/harness OK, left still bad", ai3);
history.push({ role: "ai", content: `${ai3.likelyCause} → ${ai3.nextStep}` });

const f4 =
  "Swapped P-leads left/right for a ground check: fault stayed with the LEFT magneto body, not the P-lead wiring. Timing check shows left mag timing unstable/scatter. Right mag timing steady. Conclude left magneto is defective.";
history.push({ role: "mechanic", content: f4 });
const ai4 = analyzeLocally({ symptom, tailNumber: "N12345", aircraftType: "Cessna 172", history });
const b4 = show(4, "Left mag body isolated", ai4);

const all = `${b1} ${b2} ${b3} ${b4}`;
const fail: string[] = [];
if (/exhaust\s+clamp/i.test(all)) fail.push("Still recommending exhaust clamps");
if (!/left/i.test(b2)) fail.push("Step2 did not identify LEFT side");
if (!/left/i.test(b3 + b4)) fail.push("Later steps lost LEFT isolation");
if (!/magneto|mag\b|ignition|ata 74/i.test(all)) fail.push("Not on ignition/magneto path");
if (!/left/i.test(b4) || !/defective|replace|overhaul|fault/i.test(b4)) fail.push("Final step did not conclude LEFT mag defective");
if (/right magneto is defective|RIGHT magneto is defective/i.test(b4) && !/not indicated|opposite/i.test(b4))
  fail.push("Final blamed right mag incorrectly");

if (fail.length) {
  console.log("\nRESULT: FAIL");
  fail.forEach((f) => console.log(" -", f));
  process.exit(1);
}
console.log("\nRESULT: PASS — correctly isolates LEFT magneto as defective");
