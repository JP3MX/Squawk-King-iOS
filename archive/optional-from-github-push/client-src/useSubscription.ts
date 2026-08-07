// client/src/hooks/useSubscription.ts
// Hook to access the current user's subscription tier and limits

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/queryClient";

export type Plan = "free" | "pro" | "enterprise";

export interface PlanLimits {
  maxAircraft: number;
  maxWorkOrdersPerMonth: number;
  maxAiQueriesPerMonth: number;
  maxTeamSeats: number;
  canExport: boolean;
  canAccessApi: boolean;
  adsbTracking: boolean;
}

export interface SubscriptionStatus {
  plan: Plan;
  status: string;
  currentPeriodEnd?: string;
  cancelAtPeriodEnd?: boolean;
}

const PLAN_LIMITS: Record<Plan, PlanLimits> = {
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
};

export function useSubscription() {
  const { user } = useAuth();

  const { data: subStatus, isLoading } = useQuery<SubscriptionStatus>({
    queryKey: ["/api/subscription/status"],
    queryFn: () =>
      apiRequest("GET", "/api/subscription/status").then((r) => r.json()),
    enabled: !!user,
    staleTime: 60_000,
  });

  const plan: Plan = (subStatus?.plan as Plan) ?? (user?.plan as Plan) ?? "free";
  const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;
  const isActive = subStatus?.status === "active" || subStatus?.status === "trialing";
  const isTrial = subStatus?.status === "trialing";

  function isAtLimit(feature: keyof PlanLimits, currentCount: number): boolean {
    const limit = limits[feature];
    if (typeof limit === "boolean") return !limit;
    if (limit === Infinity) return false;
    return (currentCount as number) >= (limit as number);
  }

  function requiresPlanUpgrade(feature: keyof PlanLimits, currentCount = 0): boolean {
    if (feature === "canExport" || feature === "canAccessApi" || feature === "adsbTracking") {
      return !limits[feature];
    }
    return isAtLimit(feature, currentCount);
  }

  return {
    plan,
    limits,
    isActive,
    isTrial,
    isLoading,
    subStatus,
    requiresPlanUpgrade,
    isPro: plan === "pro" || plan === "enterprise",
    isEnterprise: plan === "enterprise",
    isFree: plan === "free",
  };
}
