import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScreenStack } from "@/lib/screenStack";
import { useAircraft } from "@/context/AircraftContext";
import { apiRequest } from "@/lib/queryClient";
import { DS, bigBtn } from "@/lib/ds";
import { ScreenShell, ScreenTitle, SectionPad } from "@/components/ScreenShell";

const TYPE_SUGGESTIONS = ["Cessna 172", "Piper PA-28", "Beechcraft Bonanza", "Cirrus SR22", "Piper PA-44", "Cessna 182", "Boeing 737", "Airbus A320", "Bell 206", "Robinson R44", "Other"];
const STATUS_OPTIONS = [
  { value: "airworthy", label: "Airworthy", color: "#22c55e" },
  { value: "needs_attention", label: "Needs Attention", color: "#e8a224" },
  { value: "grounded", label: "Grounded", color: "#ef4444" },
];

export function AddAircraftScreen() {
  const { pop } = useScreenStack();
  const { setSelectedAircraft } = useAircraft();
  const qc = useQueryClient();
  const [tailNumber, setTailNumber] = useState("");
  const [aircraftType, setAircraftType] = useState("");
  const [year, setYear] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("airworthy");
  const [showSuggestions, setShowSuggestions] = useState(false);

  const mutation = useMutation({
    mutationFn: async (data: object) => {
      const res = await apiRequest("POST", "/api/fleet", data);
      return res.json();
    },
    onSuccess: (ac: { id: number; tailNumber: string; aircraftType: string }) => {
      qc.invalidateQueries({ queryKey: ["/api/fleet"] });
      setSelectedAircraft(ac.id, ac.tailNumber, ac.aircraftType);
      pop();
    },
  });

  const inputStyle: React.CSSProperties = {
    width: "100%",
    height: 56,
    background: DS.surface2,
    border: `1px solid ${DS.border}`,
    borderRadius: DS.radiusSm,
    color: DS.text,
    fontSize: 17,
    padding: "0 16px",
    outline: "none",
    boxSizing: "border-box",
  };

  return (
    <ScreenShell>
      <ScreenTitle>Add Aircraft</ScreenTitle>
      <SectionPad>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>

          <div>
            <label style={{ fontSize: 13, color: DS.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Tail Number *</label>
            <input
              style={inputStyle}
              value={tailNumber}
              onChange={e => setTailNumber(e.target.value.toUpperCase())}
              placeholder="N12345"
              maxLength={6}
            />
          </div>

          <div>
            <label style={{ fontSize: 13, color: DS.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Aircraft Type *</label>
            <input
              style={inputStyle}
              value={aircraftType}
              onChange={e => { setAircraftType(e.target.value); setShowSuggestions(true); }}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
              placeholder="e.g. Cessna 172"
            />
            {showSuggestions && aircraftType.length >= 0 && (
              <div style={{ background: DS.surface2, border: `1px solid ${DS.border}`, borderRadius: DS.radiusSm, marginTop: 4, overflow: "hidden" }}>
                {TYPE_SUGGESTIONS.filter(t => t.toLowerCase().includes(aircraftType.toLowerCase())).map(t => (
                  <button key={t} onMouseDown={() => { setAircraftType(t); setShowSuggestions(false); }}
                    style={{ display: "block", width: "100%", padding: "14px 16px", background: "none", border: "none", color: DS.text, fontSize: 16, textAlign: "left", cursor: "pointer", borderBottom: `1px solid ${DS.border}` }}>
                    {t}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label style={{ fontSize: 13, color: DS.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Year (optional)</label>
            <input style={inputStyle} value={year} onChange={e => setYear(e.target.value)} placeholder="e.g. 1978" maxLength={4} type="number" />
          </div>

          <div>
            <label style={{ fontSize: 13, color: DS.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 10 }}>Status</label>
            <div style={{ display: "flex", gap: 10 }}>
              {STATUS_OPTIONS.map(opt => (
                <button key={opt.value} onClick={() => setStatus(opt.value)}
                  style={{ flex: 1, height: 48, borderRadius: DS.radiusSm, border: `1.5px solid ${status === opt.value ? opt.color : DS.border}`, background: status === opt.value ? `${opt.color}20` : "transparent", color: status === opt.value ? opt.color : DS.textMuted, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ fontSize: 13, color: DS.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", display: "block", marginBottom: 8 }}>Notes (optional)</label>
            <textarea
              style={{ ...inputStyle, height: 80, padding: "12px 16px", resize: "vertical" as const }}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any notes about this aircraft..."
            />
          </div>

          <button
            onClick={() => mutation.mutate({ tailNumber, aircraftType, year, notes, status })}
            disabled={!tailNumber || !aircraftType || mutation.isPending}
            style={{ ...bigBtn("primary"), marginTop: 8, opacity: (!tailNumber || !aircraftType) ? 0.5 : 1 }}
          >
            {mutation.isPending ? "Adding..." : "Add to Fleet"}
          </button>
        </div>
      </SectionPad>
    </ScreenShell>
  );
}
