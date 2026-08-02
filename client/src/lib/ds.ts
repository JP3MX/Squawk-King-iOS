// Design System v2 — "Flight Deck Dark" — Squawk King IA
// Authoritative palette per v2 spec. Legacy aliases retained at bottom so
// pre-v2 screens that are still routed keep compiling/rendering.
export const DS = {
  bg: "#050810", bgDeep: "#020408", navyDark: "#0a0f1e", navy: "#0d1528",
  navyMid: "#111d35", navyLight: "#1a2a4a", gunmetal: "#1e2530", gunmetalLight: "#2a3545",
  electric: "#00a8ff", electricDim: "rgba(0,168,255,0.12)", electricGlow: "rgba(0,168,255,0.25)",
  electricBorder: "rgba(0,168,255,0.35)", cyan: "#00e5ff", cyanDim: "rgba(0,229,255,0.1)",
  green: "#00e676", greenDim: "rgba(0,230,118,0.1)", amber: "#ffab00", amberDim: "rgba(255,171,0,0.1)",
  red: "#ff1744", redDim: "rgba(255,23,68,0.1)",
  text: "#e8edf5", textMuted: "#6b7fa0", textDim: "#3a4560",
  border: "rgba(255,255,255,0.06)", borderMid: "rgba(255,255,255,0.1)", borderAccent: "rgba(0,168,255,0.3)",
  glass: "rgba(13,21,40,0.75)", glassBorder: "1px solid rgba(0,168,255,0.15)",
  fontDisplay: "'Orbitron', 'Space Grotesk', sans-serif",
  fontUI: "'Space Grotesk', system-ui, sans-serif",
  fontMono: "'Space Mono', 'Courier New', monospace",
  btnHeight: 60, btnHeightSm: 48, radius: 10, radiusSm: 6, radiusLg: 16,
  transition: "0.3s cubic-bezier(0.16,1,0.3,1)",

  // ── Legacy aliases (map old v1 keys onto the v2 palette) ──
  surface: "#0d1528", surface2: "#111d35", surface3: "#1a2a4a",
  borderHover: "rgba(255,255,255,0.1)",
  amberHover: "#00e5ff", amberBorder: "rgba(0,168,255,0.35)",
  textFaint: "#3a4560", blue: "#00a8ff",
} as const;

export const glassCard = {
  background: DS.glass,
  border: DS.glassBorder,
  backdropFilter: "blur(20px)",
  WebkitBackdropFilter: "blur(20px)",
  borderRadius: DS.radius,
} as const;

export const bigBtn = (variant: "primary" | "ghost" | "danger" | "success" = "primary"): React.CSSProperties => ({
  width: "100%",
  height: DS.btnHeight,
  borderRadius: DS.radius,
  border: "none",
  cursor: "pointer",
  fontSize: 15,
  fontWeight: 700,
  letterSpacing: "0.06em",
  fontFamily: DS.fontDisplay,
  textTransform: "uppercase",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 10,
  transition: `background ${DS.transition}, transform 0.1s`,
  ...(variant === "primary" && { background: DS.electric, color: DS.bg }),
  ...(variant === "ghost" && { background: "transparent", color: DS.electric, border: `1.5px solid ${DS.electricBorder}` }),
  ...(variant === "danger" && { background: DS.red, color: "#fff" }),
  ...(variant === "success" && { background: DS.green, color: DS.bg }),
});
