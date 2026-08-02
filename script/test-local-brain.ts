import { analyzeLocally, isLocalBrainEnabled } from "../server/ia-agent/localBrain.ts";
import { rankPalmasCases, detectSessionMode } from "../server/ia-agent/agent.ts";

process.env.IA_USE_LOCAL_BRAIN = "1";

const squawkSymptom = "During run-up at 1700 RPM, right mag drop is 600-800 RPM, left mag is fine";
const inspectionSymptom = "100 hour inspection due on C172, need airframe engine and prop checklist";

console.log("localBrain enabled:", isLocalBrainEnabled());
console.log("squawk mode:", detectSessionMode(squawkSymptom));
console.log("inspection mode:", detectSessionMode(inspectionSymptom));

console.log("top Palmas squawk cases:", rankPalmasCases(squawkSymptom, "C172", 2, "squawk").map(c => ({
  tail: c.tailNumber,
  score: c.score,
  squawk: c.squawk?.slice(0, 60),
})));

const squawkResult = analyzeLocally({
  symptom: squawkSymptom,
  tailNumber: "N20041",
  aircraftType: "C172",
});

console.log("\n--- SQUAWK LOCAL BRAIN ---");
console.log(JSON.stringify(squawkResult, null, 2));

const inspectionResult = analyzeLocally({
  symptom: inspectionSymptom,
  tailNumber: "N15008",
  aircraftType: "PA34",
});

console.log("\n--- INSPECTION LOCAL BRAIN ---");
console.log(JSON.stringify(inspectionResult, null, 2));