// client/src/components/UpgradeGate.tsx
// Shows an inline upgrade prompt when a user hits a plan limit

import { useLocation } from "wouter";
import { Lock, Zap } from "lucide-react";

interface UpgradeGateProps {
  feature: string;           // human-readable feature name
  message: string;           // why they need to upgrade
  compact?: boolean;         // compact inline version vs full card
  requiredPlan?: "pro" | "enterprise";
}

export function UpgradeGate({ feature, message, compact = false, requiredPlan = "pro" }: UpgradeGateProps) {
  const [, navigate] = useLocation();

  const planColor = requiredPlan === "enterprise" ? "#60a5fa" : "#f0b429";
  const planLabel = requiredPlan === "enterprise" ? "Enterprise" : "Pro";
  const planPrice = requiredPlan === "enterprise" ? "$79/mo" : "$19/mo";

  if (compact) {
    return (
      <div style={{
        display: "inline-flex", alignItems: "center", gap: 8,
        padding: "6px 12px", borderRadius: 6,
        background: "rgba(240,180,41,0.06)", border: "1px solid rgba(240,180,41,0.2)",
      }}>
        <Lock size={11} style={{ color: planColor }} />
        <span style={{ fontSize: 11, color: "rgba(255,255,255,0.6)" }}>{message}</span>
        <button
          onClick={() => navigate("/pricing")}
          style={{
            padding: "3px 10px", borderRadius: 4, fontSize: 10,
            background: planColor === "#f0b429" ? "rgba(240,180,41,0.15)" : "rgba(96,165,250,0.15)",
            border: `1px solid ${planColor}30`,
            color: planColor, cursor: "pointer", fontWeight: 700,
            fontFamily: "var(--font-display)",
          }}
        >
          Upgrade
        </button>
      </div>
    );
  }

  return (
    <div style={{
      borderRadius: 12, padding: "28px 24px", textAlign: "center",
      background: "rgba(14,18,28,0.9)", border: "1px solid rgba(240,180,41,0.15)",
      maxWidth: 420, margin: "0 auto",
    }}>
      <div style={{
        width: 48, height: 48, borderRadius: 12, margin: "0 auto 16px",
        background: "rgba(240,180,41,0.08)", border: "1px solid rgba(240,180,41,0.2)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <Lock size={22} style={{ color: planColor }} />
      </div>
      <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 16, marginBottom: 8 }}>
        {feature} — {planLabel} Feature
      </div>
      <div style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", marginBottom: 22, lineHeight: 1.6 }}>
        {message}
      </div>
      <button
        onClick={() => navigate("/pricing")}
        style={{
          width: "100%", padding: "11px", borderRadius: 8, fontSize: 12,
          background: planColor === "#f0b429" ? "rgba(240,180,41,0.12)" : "rgba(96,165,250,0.12)",
          border: `1px solid ${planColor}40`,
          color: planColor, cursor: "pointer", fontFamily: "var(--font-display)",
          fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
        }}
      >
        <Zap size={13} />
        Upgrade to {planLabel} — {planPrice}
      </button>
      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", marginTop: 10 }}>
        14-day free trial · No credit card required · Cancel anytime
      </div>
    </div>
  );
}
