import type { AircraftType } from "@/components/Cessna3D";

/** Map fleet/catalog display names to the closest available 3D model key. */
export function resolveAircraftModelKey(aircraftType?: string | null): AircraftType {
  if (!aircraftType) return "piper";
  const t = aircraftType.toLowerCase();

  if (t.includes("piper") || t.includes("warrior") || t.includes("pa-28") || t.includes("pa28") || t.includes("cherokee"))
    return "piper";
  if (t.includes("seminole") || t.includes("seneca") || t.includes("aztec") || t.includes("pa-44") || t.includes("pa-34") || t.includes("pa-23"))
    return "atr42";
  if (t.includes("cirrus") || t.includes("tecnam") || t.includes("citation") || t.includes("jet"))
    return "citation";
  if (t.includes("cessna") || t.includes("172") || t.includes("152") || t.includes("skyhawk"))
    return "piper";
  if (t.includes("engine") || t.includes("powerplant"))
    return "radial";

  return "piper";
}

export function isTwinEngine(aircraftType?: string | null): boolean {
  if (!aircraftType) return false;
  const t = aircraftType.toLowerCase();
  return t.includes("twin") || t.includes("seminole") || t.includes("seneca") || t.includes("aztec") || t.includes("p2006");
}