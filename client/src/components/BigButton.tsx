import React from "react";
import { DS } from "../lib/ds";

interface BigButtonProps {
  label: string;
  icon?: React.ReactNode;
  variant?: "primary" | "ghost" | "danger" | "success";
  size?: "normal" | "large";
  onClick?: () => void;
  disabled?: boolean;
  style?: React.CSSProperties;
}

export function BigButton({ label, icon, variant = "primary", size = "normal", onClick, disabled, style }: BigButtonProps) {
  const height = size === "large" ? 72 : DS.btnHeight;
  const baseStyle: React.CSSProperties = {
    height, minHeight: height, width: "100%", display: "flex", alignItems: "center",
    justifyContent: "center", gap: 10, borderRadius: DS.radius, border: "none",
    fontFamily: DS.fontDisplay, fontSize: 14, fontWeight: 700, letterSpacing: "0.08em",
    textTransform: "uppercase" as const, cursor: disabled ? "not-allowed" : "pointer",
    transition: DS.transition, opacity: disabled ? 0.5 : 1,
    ...(variant === "primary" && { background: DS.electric, color: DS.bg }),
    ...(variant === "ghost" && { background: "transparent", color: DS.electric, border: `1.5px solid ${DS.electric}` }),
    ...(variant === "danger" && { background: DS.red, color: "#fff" }),
    ...(variant === "success" && { background: DS.green, color: DS.bg }),
    ...style,
  };
  return (
    <button style={baseStyle} onClick={onClick} disabled={disabled}>
      {icon && <span style={{ display: "flex", alignItems: "center" }}>{icon}</span>}
      {label}
    </button>
  );
}
