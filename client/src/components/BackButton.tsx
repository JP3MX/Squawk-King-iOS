import { useScreenStack } from "@/lib/screenStack";
import { DS } from "@/lib/ds";

export function BackButton({ label = "BACK" }: { label?: string }) {
  const { canGoBack, pop } = useScreenStack();
  if (!canGoBack) return null;
  return (
    <button
      onClick={pop}
      aria-label="Go back"
      style={{
        position: "fixed", top: 16, left: 16, zIndex: 200, height: 40, padding: "0 16px",
        background: "rgba(5,8,16,0.9)", border: `1px solid ${DS.electricBorder}`,
        borderRadius: DS.radiusSm, fontFamily: DS.fontMono, fontSize: 13, color: DS.electric,
        cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
        backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)",
      }}
    >
      ‹ {label}
    </button>
  );
}
