import { ReactNode, CSSProperties } from "react";
import { DS } from "@/lib/ds";

interface Props {
  children: ReactNode;
  style?: CSSProperties;
  padTop?: boolean; // adds top padding for back button clearance
}

export function ScreenShell({ children, style, padTop = true }: Props) {
  return (
    <div
      style={{
        minHeight: "100dvh",
        background: DS.bg,
        color: DS.text,
        fontFamily: "'Space Grotesk', sans-serif",
        paddingTop: padTop ? 68 : 0,
        paddingBottom: 32,
        overflowY: "auto",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function ScreenTitle({ children, sub }: { children: ReactNode; sub?: string }) {
  return (
    <div style={{ padding: "24px 20px 8px" }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, color: DS.text, margin: 0, lineHeight: 1.1 }}>
        {children}
      </h1>
      {sub && <p style={{ fontSize: 14, color: DS.textMuted, margin: "6px 0 0", letterSpacing: "0.02em" }}>{sub}</p>}
    </div>
  );
}

export function SectionPad({ children }: { children: ReactNode }) {
  return <div style={{ padding: "0 20px" }}>{children}</div>;
}
