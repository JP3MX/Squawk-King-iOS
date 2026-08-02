type CaseNumberBadgeProps = {
  caseNumber: string;
  size?: "sm" | "md";
};

export default function CaseNumberBadge({ caseNumber, size = "md" }: CaseNumberBadgeProps) {
  const sm = size === "sm";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontFamily: "var(--font-display, 'Rajdhani', sans-serif)",
        fontWeight: 700,
        letterSpacing: "0.08em",
        fontSize: sm ? 9 : 11,
        color: "var(--gold-bright, #f0b429)",
        background: "rgba(240,180,41,0.1)",
        border: "1px solid rgba(240,180,41,0.28)",
        borderRadius: 4,
        padding: sm ? "2px 6px" : "3px 8px",
        whiteSpace: "nowrap",
      }}
      title="Squawk King case number"
    >
      {caseNumber}
    </span>
  );
}