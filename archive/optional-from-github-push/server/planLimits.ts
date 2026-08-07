// server/planLimits.ts
// Tier limits for Squawk King IA subscription plans

export type Plan = "free" | "pro" | "enterprise";

export const PLAN_LIMITS = {
  free: {
    maxAircraft: 1,
    maxWorkOrdersPerMonth: 3,
    maxAiQueriesPerMonth: 5,
    maxTeamSeats: 1,
    canExport: false,
    canAccessApi: false,
    adsbTracking: false,
  },
  pro: {
    maxAircraft: 5,
    maxWorkOrdersPerMonth: Infinity,
    maxAiQueriesPerMonth: 50,
    maxTeamSeats: 1,
    canExport: true,
    canAccessApi: false,
    adsbTracking: true,
  },
  enterprise: {
    maxAircraft: Infinity,
    maxWorkOrdersPerMonth: Infinity,
    maxAiQueriesPerMonth: Infinity,
    maxTeamSeats: 10,
    canExport: true,
    canAccessApi: true,
    adsbTracking: true,
  },
} as const;

export function getLimits(plan: string) {
  return PLAN_LIMITS[(plan as Plan) ?? "free"] ?? PLAN_LIMITS.free;
}
