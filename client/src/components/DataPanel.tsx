import React from "react";

export function DataPanel({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ background: "rgba(13,21,40,0.82)", border: "1px solid rgba(0,168,255,0.15)", borderRadius: 12, backdropFilter: "blur(20px)", padding: "18px 20px", ...style }}>
      {children}
    </div>
  );
}
