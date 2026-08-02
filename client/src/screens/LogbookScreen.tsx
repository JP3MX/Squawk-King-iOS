import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useScreenStack } from "@/lib/screenStack";
import { useAircraft } from "@/context/AircraftContext";
import { apiRequest } from "@/lib/queryClient";
import { DS } from "@/lib/ds";
import { isTwinEngine } from "@/lib/aircraftModels";
import { ScreenShell, SectionPad } from "@/components/ScreenShell";
import { StatusBadge } from "@/components/StatusBadge";
import { BigButton } from "@/components/BigButton";
import type { LogbookEntry } from "@shared/schema";

const TABS = [
  { key: "airframe", label: "Airframe" },
  { key: "engine", label: "Engine" },
  { key: "propeller", label: "Propeller" },
];

const STRIPE: Record<string, string> = {
  annual: DS.electric, "100hour": "#a855f7", repair: DS.amber,
  unscheduled: DS.amber, ad_compliance: DS.cyan, maintenance: DS.electric,
  inspection: DS.electric,
};

export function LogbookScreen() {
  const { push } = useScreenStack();
  const qc = useQueryClient();
  const { selectedAircraftId, selectedAircraftTail, selectedAircraftType } = useAircraft();
  const [tab, setTab] = useState("airframe");

  const aircraftQs = selectedAircraftId ? `?aircraftId=${selectedAircraftId}` : "";
  const { data: entries = [] } = useQuery<LogbookEntry[]>({ queryKey: [`/api/logbook${aircraftQs}`] });

  const tabEntries = entries.filter(e => ((e as any).tab ?? "airframe") === tab);

  const newEntry = async (opts?: { title?: string; entryType?: string }) => {
    const res = await apiRequest("POST", "/api/logbook?draft=1", {
      tailNumber: selectedAircraftTail, aircraftType: selectedAircraftType,
      aircraftId: selectedAircraftId, tab,
      title: opts?.title,
      entryType: opts?.entryType,
    });
    const draft = await res.json();
    qc.invalidateQueries({ queryKey: [`/api/logbook${aircraftQs}`] });
    push("logbook_entry", { entryId: draft.id, tailNumber: selectedAircraftTail, aircraftType: selectedAircraftType, aircraftId: selectedAircraftId });
  };

  const twin = isTwinEngine(selectedAircraftType);
  const quickAdds: { label: string; title: string; entryType?: string }[] =
    tab === "airframe"
      ? [
          { label: "+ Annual Inspection", title: "Airframe Annual", entryType: "annual" },
          { label: "+ 100-Hour Inspection", title: "Airframe 100-Hour", entryType: "100hour" },
        ]
      : tab === "engine"
        ? twin
          ? [
              { label: "+ Left Engine", title: "Left Engine" },
              { label: "+ Right Engine", title: "Right Engine" },
            ]
          : [{ label: "+ Engine Entry", title: "Engine" }]
        : twin
          ? [
              { label: "+ Left Propeller", title: "Left Propeller" },
              { label: "+ Right Propeller", title: "Right Propeller" },
            ]
          : [{ label: "+ Propeller Entry", title: "Propeller" }];

  return (
    <ScreenShell>
      <div style={{ padding: "8px 20px 0", marginLeft: 70 }}>
        <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.18em", color: DS.electric }}>
          LOGBOOK {selectedAircraftTail ? `· ${selectedAircraftTail}` : ""}
        </div>
      </div>

      {/* Tab bar */}
      <div style={{ display: "flex", borderBottom: `1px solid ${DS.border}`, margin: "16px 0 0", padding: "0 20px" }}>
        {TABS.map(t => {
          const active = tab === t.key;
          return (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              flex: 1, padding: "12px 0", background: active ? DS.electricDim : "transparent",
              border: "none", borderBottom: `2px solid ${active ? DS.electric : "transparent"}`,
              color: active ? DS.electric : DS.textMuted, fontSize: 15, fontWeight: 600,
              fontFamily: DS.fontUI, cursor: "pointer",
            }}>
              {t.label}
            </button>
          );
        })}
      </div>

      <SectionPad>
        <div style={{ margin: "16px 0", display: "flex", flexDirection: "column", gap: 10 }}>
          <BigButton label={`+ New ${TABS.find(t => t.key === tab)?.label} Entry`} variant="primary" onClick={() => newEntry()} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {quickAdds.map(q => (
              <button
                key={q.label}
                onClick={() => newEntry({ title: q.title, entryType: q.entryType })}
                style={{
                  padding: "10px 14px", borderRadius: 20, cursor: "pointer", fontSize: 12, fontWeight: 600,
                  background: "transparent", color: DS.electric, border: `1.5px solid ${DS.electricBorder}`,
                }}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {tabEntries.length === 0 && (
            <div style={{ color: DS.textMuted, fontSize: 14, padding: "12px 0" }}>
              No entries in this section yet.
            </div>
          )}
          {tabEntries.map(e => {
            const type = (e as any).entryType || "maintenance";
            return (
              <button key={e.id} onClick={() => push("logbook_entry", { entryId: e.id, tailNumber: e.tailNumber, aircraftType: e.aircraftType, aircraftId: (e as any).aircraftId })} style={{
                position: "relative", textAlign: "left", width: "100%", cursor: "pointer",
                background: "rgba(13,21,40,0.82)", border: `1px solid ${DS.border}`, borderRadius: DS.radius,
                padding: "16px 16px 16px 22px", minHeight: 80, color: DS.text, overflow: "hidden",
              }}>
                <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: STRIPE[type] || DS.electric }} />
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: DS.textMuted }}>
                    {type.replace(/_/g, " ")}
                  </span>
                  <StatusBadge status={(e as any).status || "draft"} />
                </div>
                <div style={{ fontFamily: DS.fontDisplay, fontSize: 17, fontWeight: 700, margin: "6px 0 2px" }}>
                  {e.date}
                </div>
                <div style={{ fontSize: 13, color: DS.textMuted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {e.mechanicName ? `${e.mechanicName} · ` : ""}{(e as any).title || e.workPerformed || "Untitled entry"}
                </div>
              </button>
            );
          })}
        </div>
      </SectionPad>
    </ScreenShell>
  );
}
