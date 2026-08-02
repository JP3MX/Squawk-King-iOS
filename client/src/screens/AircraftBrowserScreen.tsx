import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useScreenStack } from "@/lib/screenStack";
import { useAircraft } from "@/context/AircraftContext";
import { DS } from "@/lib/ds";
import { ScreenShell, ScreenTitle, SectionPad } from "@/components/ScreenShell";
import { SectionHeader } from "@/components/SectionHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { BigButton } from "@/components/BigButton";
import type { Aircraft } from "@shared/schema";

const CATALOG = [
  "Cessna 152", "Cessna 172 (Skyhawk)", "Piper PA-28 (Warrior)", "Piper PA-44 (Seminole)",
  "Piper PA-34 (Seneca)", "Piper PA-23 (Aztec)", "Cirrus SR20", "Cirrus SR22",
  "Tecnam P2008", "Tecnam P2006T",
];

export function AircraftBrowserScreen() {
  const { push, pop } = useScreenStack();
  const { selectedAircraftType, setSelectedAircraft, setSelectedAircraftType } = useAircraft();
  const { data: fleet = [] } = useQuery<Aircraft[]>({ queryKey: ["/api/fleet"] });
  const [showCatalog, setShowCatalog] = useState(false);

  const selectFleet = (ac: Aircraft) => {
    setSelectedAircraft(ac.id, ac.tailNumber, ac.aircraftType);
    pop();
  };

  return (
    <ScreenShell>
      <ScreenTitle sub="Pick from your fleet">Aircraft</ScreenTitle>
      <SectionPad>
        <div style={{ marginBottom: 28 }}>
          <SectionHeader label="Your Fleet" />
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 10 }}>
            {fleet.length === 0 && (
              <div style={{ color: DS.textMuted, fontSize: 14, padding: "16px 0" }}>
                No aircraft yet. Add your first aircraft below.
              </div>
            )}
            {fleet.map(ac => (
              <button key={ac.id} onClick={() => selectFleet(ac)} style={cardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontFamily: DS.fontDisplay, fontSize: 20, fontWeight: 700, color: DS.text }}>
                    {ac.tailNumber}
                  </div>
                  <StatusBadge status={ac.status} />
                </div>
                <div style={{ fontSize: 13, color: DS.textMuted, marginTop: 4 }}>
                  {ac.aircraftType}{ac.year ? ` · ${ac.year}` : ""}
                </div>
              </button>
            ))}
          </div>
          <div style={{ marginTop: 14 }}>
            <BigButton label="+ Add Aircraft" variant="ghost" onClick={() => push("add_aircraft")} />
          </div>
        </div>

        <div>
          <button
            onClick={() => setShowCatalog(s => !s)}
            style={{
              width: "100%", textAlign: "left", padding: "14px 16px", cursor: "pointer",
              background: DS.navy, border: `1px solid ${DS.border}`, borderRadius: DS.radius,
              color: DS.textMuted, fontSize: 13, fontWeight: 600,
            }}
          >
            {showCatalog ? "Hide" : "Browse"} 3D model types (no tail number) {showCatalog ? "▴" : "▾"}
          </button>
          {showCatalog && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
              {CATALOG.map(type => {
                const active = selectedAircraftType === type;
                return (
                  <button
                    key={type}
                    onClick={() => { setSelectedAircraftType(type); pop(); }}
                    style={{
                      textAlign: "left", padding: "14px 14px", cursor: "pointer",
                      background: active ? DS.electricDim : DS.navy,
                      border: `1px solid ${active ? DS.electricBorder : DS.border}`,
                      borderRadius: DS.radius, color: active ? DS.electric : DS.text,
                      fontSize: 13, fontWeight: 600,
                    }}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </SectionPad>
    </ScreenShell>
  );
}

const cardStyle: React.CSSProperties = {
  textAlign: "left", cursor: "pointer", width: "100%",
  background: "rgba(13,21,40,0.82)", border: `1px solid ${DS.borderAccent}`,
  borderRadius: DS.radius, padding: "16px 18px", color: DS.text,
};
