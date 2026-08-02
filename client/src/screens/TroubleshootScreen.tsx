import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useScreenStack } from "@/lib/screenStack";
import { useAircraft } from "@/context/AircraftContext";
import { DS } from "@/lib/ds";
import { ScreenShell, SectionPad } from "@/components/ScreenShell";
import { SectionHeader } from "@/components/SectionHeader";
import { BigButton } from "@/components/BigButton";
import { StatusBadge } from "@/components/StatusBadge";
import MaintenanceDisclaimer from "@/components/MaintenanceDisclaimer";
import CaseNumberBadge from "@/components/CaseNumberBadge";
import CaseLookup from "@/components/CaseLookup";

const QUICK_TAGS = [
  "Engine rough", "Won't start", "Fuel smell", "Mag drop",
  "Oil leak", "Vibration", "Avionics fault", "Landing gear",
];

interface Session {
  id: number; caseNumber?: string | null; symptom: string; system: string; severity: string; status: string; createdAt: string;
}

export function TroubleshootScreen() {
  const { push } = useScreenStack();
  const { selectedAircraftId, selectedAircraftTail, selectedAircraftType } = useAircraft();
  const [text, setText] = useState("");

  const qs = selectedAircraftId ? `?aircraftId=${selectedAircraftId}` : "";
  const { data: sessions = [] } = useQuery<Session[]>({ queryKey: [`/api/troubleshoot${qs}`] });

  const addTag = (tag: string) =>
    setText(t => (t.trim() ? `${t.trim()}, ${tag.toLowerCase()}` : tag));

  const begin = () => {
    if (text.trim().length < 3) return;
    push("troubleshoot_session", {
      symptom: text.trim(),
      tailNumber: selectedAircraftTail,
      aircraftType: selectedAircraftType,
      aircraftId: selectedAircraftId,
    });
  };

  return (
    <ScreenShell>
      <SectionPad>
        <div style={{ paddingTop: 8, marginBottom: 18 }}>
          <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.18em", color: DS.electric }}>
            TROUBLESHOOT {selectedAircraftTail ? `· ${selectedAircraftTail}` : ""}
          </div>
          <h1 style={{ fontFamily: DS.fontDisplay, fontSize: 24, fontWeight: 700, margin: "8px 0 0", color: DS.text }}>
            What is the discrepancy?
          </h1>
        </div>

        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Describe the squawk, symptom, or observed discrepancy..."
          style={{
            width: "100%", minHeight: 130, padding: "14px 16px", resize: "vertical",
            background: DS.navy, border: `1px solid ${DS.borderAccent}`, borderRadius: DS.radius,
            color: DS.text, fontSize: 15, fontFamily: DS.fontUI, outline: "none", boxSizing: "border-box",
          }}
        />

        <div style={{ margin: "16px 0 8px" }}>
          <SectionHeader label="Quick symptom tags" />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 22 }}>
          {QUICK_TAGS.map(tag => (
            <button key={tag} onClick={() => addTag(tag)} style={tagStyle}>{tag}</button>
          ))}
        </div>

        <BigButton label="Begin Diagnosis  →" variant="primary" onClick={begin} disabled={text.trim().length < 3} />
        <MaintenanceDisclaimer compact style={{ marginTop: 14 }} />

        <CaseLookup
          onSelect={session => push("troubleshoot_session", {
            sessionId: session.id,
            caseNumber: session.caseNumber,
            symptom: session.symptom,
            tailNumber: selectedAircraftTail,
            aircraftType: selectedAircraftType,
            aircraftId: selectedAircraftId,
            readOnly: true,
          })}
        />

        <div style={{ marginTop: 30 }}>
          <SectionHeader label="Past Sessions" />
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            {sessions.length === 0 && (
              <div style={{ color: DS.textMuted, fontSize: 13 }}>No past sessions for this aircraft.</div>
            )}
            {sessions.map(s => (
              <button
                key={s.id}
                onClick={() => push("troubleshoot_session", { sessionId: s.id, symptom: s.symptom, tailNumber: selectedAircraftTail, aircraftType: selectedAircraftType, aircraftId: selectedAircraftId, readOnly: true })}
                style={pastCard}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={{ fontSize: 14, color: DS.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {s.symptom}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    {s.caseNumber && <CaseNumberBadge caseNumber={s.caseNumber} size="sm" />}
                    <StatusBadge status={s.status === "resolved" ? "signed" : "draft"} />
                  </div>
                </div>
                <div style={{ fontFamily: DS.fontMono, fontSize: 11, color: DS.textMuted, marginTop: 4 }}>
                  {s.system} · {(s.createdAt || "").split("T")[0]}
                </div>
              </button>
            ))}
          </div>
        </div>
      </SectionPad>
    </ScreenShell>
  );
}

const tagStyle: React.CSSProperties = {
  background: DS.navyMid, border: `1px solid ${DS.border}`, borderRadius: 20,
  color: DS.textMuted, fontSize: 13, padding: "8px 14px", cursor: "pointer",
};
const pastCard: React.CSSProperties = {
  textAlign: "left", width: "100%", cursor: "pointer",
  background: DS.navy, border: `1px solid ${DS.border}`, borderRadius: DS.radius, padding: "12px 16px",
};
