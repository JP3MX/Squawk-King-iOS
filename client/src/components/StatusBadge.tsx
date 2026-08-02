import { DS } from "../lib/ds";

type BadgeStatus = "airworthy" | "needs_attention" | "grounded" | "draft" | "complete" | "signed";

const COLORS: Record<BadgeStatus, { bg: string; color: string }> = {
  airworthy: { bg: DS.greenDim, color: DS.green },
  needs_attention: { bg: DS.amberDim, color: DS.amber },
  grounded: { bg: DS.redDim, color: DS.red },
  draft: { bg: "rgba(107,127,160,0.15)", color: DS.textMuted },
  complete: { bg: DS.electricDim, color: DS.electric },
  signed: { bg: DS.greenDim, color: DS.green },
};

export function StatusBadge({ status }: { status: string }) {
  const c = COLORS[status as BadgeStatus] || COLORS.draft;
  return (
    <span style={{ fontFamily: DS.fontDisplay, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", background: c.bg, color: c.color, padding: "3px 10px", borderRadius: 20 }}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
