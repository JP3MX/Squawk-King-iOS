import { DS } from "../lib/ds";

export function SectionHeader({ label }: { label: string }) {
  return (
    <div style={{ fontFamily: DS.fontMono, fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", color: DS.electric, marginBottom: 8 }}>
      {label}
    </div>
  );
}
