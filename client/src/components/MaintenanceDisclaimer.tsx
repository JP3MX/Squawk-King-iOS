import type { CSSProperties } from "react";
import { Shield } from "lucide-react";
import { DOMAIN_RESTRICTION_SUMMARY, MAINTENANCE_DISCLAIMER } from "@shared/constants";

type MaintenanceDisclaimerProps = {
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
};

export default function MaintenanceDisclaimer({ compact = false, className, style }: MaintenanceDisclaimerProps) {
  const baseStyle: CSSProperties = {
    display: "flex",
    alignItems: "flex-start",
    gap: compact ? 6 : 8,
    padding: compact ? "8px 10px" : "10px 12px",
    borderRadius: 6,
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.08)",
  };

  return (
    <div
      className={className}
      role="note"
      aria-label="Maintenance assistance disclaimer"
      style={{ ...baseStyle, ...style }}
    >
      <Shield
        size={compact ? 12 : 14}
        style={{ color: "var(--gold-bright, rgba(212,169,58,0.85))", flexShrink: 0, marginTop: 1 }}
        aria-hidden
      />
      <div>
        <p
          style={{
            margin: 0,
            fontSize: compact ? 10 : 11,
            lineHeight: 1.55,
            color: "var(--text-muted, rgba(140,150,165,0.75))",
            fontFamily: "var(--font-body, 'Inter', sans-serif)",
          }}
        >
          {MAINTENANCE_DISCLAIMER}
        </p>
        <p
          style={{
            margin: compact ? "6px 0 0" : "8px 0 0",
            fontSize: compact ? 9 : 10,
            lineHeight: 1.5,
            color: "var(--text-muted, rgba(140,150,165,0.6))",
            fontFamily: "var(--font-body, 'Inter', sans-serif)",
          }}
        >
          {DOMAIN_RESTRICTION_SUMMARY}
        </p>
      </div>
    </div>
  );
}