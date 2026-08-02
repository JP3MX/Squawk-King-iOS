import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { useScreenStack } from "@/lib/screenStack";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/queryClient";
import { DS } from "@/lib/ds";
import { BigButton } from "@/components/BigButton";
import type { LogbookEntry } from "@shared/schema";

const ENTRY_TYPES = [
  { key: "annual", label: "Annual" },
  { key: "100hour", label: "100-Hour" },
  { key: "repair", label: "Repair" },
  { key: "unscheduled", label: "Unscheduled" },
  { key: "ad_compliance", label: "AD Compliance" },
];
const CERT_TYPES = ["A&P", "IA", "Repairman"];

interface Part { partNumber: string; serialNumber: string; description: string; details: string; }
interface RefData { faaReg?: string; mmRef?: string; adNumber?: string; approvedData?: string; }

const emptyPart = (): Part => ({ partNumber: "", serialNumber: "", description: "", details: "" });

export function LogbookEntryScreen() {
  const { params, push } = useScreenStack();
  const { user } = useAuth();
  const { entryId, tailNumber, aircraftType, aircraftId, prefillWork, prefillSteps } = params as any;

  const [open, setOpen] = useState<number | null>(1);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  // editable fields
  const [entryType, setEntryType] = useState("repair");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [hobbsTime, setHobbsTime] = useState("");
  const [title, setTitle] = useState("");
  const [workPerformed, setWorkPerformed] = useState<string>(prefillWork || "");
  const [steps, setSteps] = useState<string[]>(prefillSteps || []);
  const [partsInstalled, setPartsInstalled] = useState<Part[]>([]);
  const [partsRemoved, setPartsRemoved] = useState<Part[]>([]);
  const [additionalWork, setAdditionalWork] = useState("");
  const [refData, setRefData] = useState<RefData>({});
  const [mechanicName, setMechanicName] = useState(user?.name || "");
  const [mechCertNumber, setMechCertNumber] = useState("");
  const [mechCertType, setMechCertType] = useState("A&P");
  const [rts, setRts] = useState(false);

  const loaded = useRef(false);
  const debounce = useRef<ReturnType<typeof setTimeout>>();
  const [showTsPicker, setShowTsPicker] = useState(false);
  const [activeEntryId, setActiveEntryId] = useState<number | undefined>(entryId);

  // Create draft when opened from troubleshoot without an existing entry
  useEffect(() => {
    if (activeEntryId || !tailNumber) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest("POST", "/api/logbook?draft=1", {
          tailNumber, aircraftType, aircraftId, tab: "airframe",
          workPerformed: prefillWork || "",
        });
        const draft = await res.json();
        if (!cancelled) {
          setActiveEntryId(draft.id);
          if (prefillWork) setWorkPerformed(prefillWork);
          if (prefillSteps?.length) setSteps(prefillSteps);
        }
      } catch { /* autosave will retry on next edit */ }
    })();
    return () => { cancelled = true; };
  }, [activeEntryId, tailNumber, aircraftType, aircraftId, prefillWork, prefillSteps]);

  // Load existing entry once
  const { data: entry } = useQuery<LogbookEntry>({ queryKey: [`/api/logbook/${activeEntryId}`], enabled: !!activeEntryId });
  useEffect(() => {
    if (!entry || loaded.current) return;
    loaded.current = true;
    const e = entry as any;
    if (e.entryType) setEntryType(e.entryType);
    if (e.date) setDate(e.date);
    if (e.hobbsTime) setHobbsTime(e.hobbsTime);
    if (e.title) setTitle(e.title);
    if (e.workPerformed) setWorkPerformed(w => w || e.workPerformed);
    if (e.stepsJson) try { setSteps(s => s.length ? s : JSON.parse(e.stepsJson)); } catch {}
    if (e.partsInstalledJson) try { setPartsInstalled(JSON.parse(e.partsInstalledJson)); } catch {}
    if (e.partsRemovedJson) try { setPartsRemoved(JSON.parse(e.partsRemovedJson)); } catch {}
    if (e.additionalWork) setAdditionalWork(e.additionalWork);
    if (e.refData) try { setRefData(JSON.parse(e.refData)); } catch {}
    if (e.mechanicName) setMechanicName(e.mechanicName);
    if (e.mechCertNumber) setMechCertNumber(e.mechCertNumber);
    if (e.mechCertType) setMechCertType(e.mechCertType);
  }, [entry]);

  const buildPayload = useCallback(() => ({
    tailNumber, aircraftType, aircraftId, tab: (entry as any)?.tab ?? "airframe",
    entryType, date, hobbsTime, title, workPerformed,
    stepsJson: JSON.stringify(steps),
    partsInstalledJson: JSON.stringify(partsInstalled),
    partsRemovedJson: JSON.stringify(partsRemoved),
    additionalWork, refData: JSON.stringify(refData),
    mechanicName, mechCertNumber, mechCertType,
  }), [tailNumber, aircraftType, aircraftId, entry, entryType, date, hobbsTime, title, workPerformed, steps, partsInstalled, partsRemoved, additionalWork, refData, mechanicName, mechCertNumber, mechCertType]);

  // Debounced autosave (skip until initial load resolved)
  useEffect(() => {
    if (!activeEntryId) return;
    if (entry === undefined) return; // still loading
    setSaveState("saving");
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      try {
        await apiRequest("PATCH", `/api/logbook/${activeEntryId}`, buildPayload());
        setSaveState("saved");
      } catch {
        setSaveState("idle");
      }
    }, 1500);
    return () => { if (debounce.current) clearTimeout(debounce.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildPayload, activeEntryId]);

  const goSign = async () => {
    if (activeEntryId) await apiRequest("PATCH", `/api/logbook/${activeEntryId}`, { ...buildPayload(), status: "complete" });
    push("sign_print", {
      entry: { ...buildPayload(), entryType, steps: steps.map(text => ({ text })), parts: partsInstalled.map(p => ({ partNumber: p.partNumber, description: p.description, qty: 1 })), references: [refData.faaReg, refData.mmRef, refData.adNumber, refData.approvedData].filter(Boolean).join("; "), mechanicName, mechCertNumber },
      tailNumber, aircraftType,
    });
  };

  return (
    <div style={{ minHeight: "100dvh", background: DS.bg, color: DS.text, fontFamily: DS.fontUI, paddingTop: 60, paddingBottom: 90 }}>
      {/* save indicator */}
      <div style={{ position: "fixed", top: 18, right: 16, zIndex: 150, fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.12em", color: DS.electric }}>
        {saveState === "saving" ? "SAVING..." : saveState === "saved" ? "SAVED" : ""}
      </div>

      <div style={{ padding: "8px 16px 0", marginLeft: 70 }}>
        <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.16em", color: DS.textMuted }}>
          {tailNumber || "—"} · {aircraftType || "—"}
        </div>
      </div>

      <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: 12 }}>
        <Section n={1} title="Entry Header" open={open} setOpen={setOpen}>
          <Label>Entry Type</Label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {ENTRY_TYPES.map(t => (
              <button key={t.key} onClick={() => setEntryType(t.key)} style={pillStyle(entryType === t.key)}>{t.label}</button>
            ))}
          </div>
          <Label>Date Performed</Label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} style={{ ...inputStyle, height: 56, marginBottom: 14 }} />
          <Label>Aircraft Hobbs / Tach Time</Label>
          <input value={hobbsTime} onChange={e => setHobbsTime(e.target.value)} placeholder="e.g. 1350.4" style={{ ...inputStyle, marginBottom: 14 }} />
          <Label>Title / Summary (optional)</Label>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Short summary" style={inputStyle} />
        </Section>

        <Section n={2} title="Work Performed" open={open} setOpen={setOpen}>
          <textarea value={workPerformed} onChange={e => setWorkPerformed(e.target.value)} placeholder="Primary maintenance description..." style={{ ...inputStyle, minHeight: 160, padding: "12px 14px", resize: "vertical" }} />
          <div style={{ marginTop: 12 }}>
            <BigButton label="Build from Troubleshooting" variant="ghost" onClick={() => setShowTsPicker(true)} />
          </div>
          {showTsPicker && (
            <TroubleshootPicker
              aircraftId={aircraftId}
              onClose={() => setShowTsPicker(false)}
              onPick={(txt) => { setWorkPerformed(w => w ? `${w}\n${txt}` : txt); setShowTsPicker(false); }}
            />
          )}
        </Section>

        <Section n={3} title="Steps Performed" open={open} setOpen={setOpen}>
          {steps.map((s, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <span style={{ fontFamily: DS.fontMono, color: DS.electric, width: 22 }}>{i + 1}.</span>
              <input value={s} onChange={e => setSteps(arr => arr.map((x, j) => j === i ? e.target.value : x))} style={{ ...inputStyle, height: 48 }} />
              <button onClick={() => setSteps(arr => arr.filter((_, j) => j !== i))} style={delBtn}>×</button>
            </div>
          ))}
          <BigButton label="+ Add Step" variant="ghost" onClick={() => setSteps(arr => [...arr, ""])} />
        </Section>

        <Section n={4} title="Installed Parts" open={open} setOpen={setOpen}>
          <PartList parts={partsInstalled} setParts={setPartsInstalled} detailLabel="Installation Details" addLabel="+ Add Installed Part" />
        </Section>

        <Section n={5} title="Removed Parts" open={open} setOpen={setOpen}>
          <PartList parts={partsRemoved} setParts={setPartsRemoved} detailLabel="Removal Details" addLabel="+ Add Removed Part" />
        </Section>

        <Section n={6} title="Additional Work Performed" open={open} setOpen={setOpen}>
          <div style={{ fontSize: 12, color: DS.textMuted, marginBottom: 8 }}>
            Document any unexpected repairs, additional discrepancies found, or extra work performed.
          </div>
          <textarea value={additionalWork} onChange={e => setAdditionalWork(e.target.value)} style={{ ...inputStyle, minHeight: 100, padding: "12px 14px", resize: "vertical" }} />
        </Section>

        <Section n={7} title="References & Compliance" open={open} setOpen={setOpen}>
          <Label>FAA Regulation Reference</Label>
          <input value={refData.faaReg || ""} onChange={e => setRefData(r => ({ ...r, faaReg: e.target.value }))} style={{ ...inputStyle, marginBottom: 12 }} />
          <Label>Maintenance Manual Reference</Label>
          <input value={refData.mmRef || ""} onChange={e => setRefData(r => ({ ...r, mmRef: e.target.value }))} style={{ ...inputStyle, marginBottom: 12 }} />
          <Label>AD Number (if applicable)</Label>
          <input value={refData.adNumber || ""} onChange={e => setRefData(r => ({ ...r, adNumber: e.target.value }))} style={{ ...inputStyle, marginBottom: 12 }} />
          <Label>Approved Data Used</Label>
          <input value={refData.approvedData || ""} onChange={e => setRefData(r => ({ ...r, approvedData: e.target.value }))} style={inputStyle} />
        </Section>

        <Section n={8} title="Mechanic Certification" open={open} setOpen={setOpen}>
          <Label>Mechanic Name</Label>
          <input value={mechanicName} onChange={e => setMechanicName(e.target.value)} style={{ ...inputStyle, marginBottom: 12 }} />
          <Label>Certificate Number</Label>
          <input value={mechCertNumber} onChange={e => setMechCertNumber(e.target.value)} placeholder="A&P #" style={{ ...inputStyle, marginBottom: 12 }} />
          <Label>Certificate Type</Label>
          <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            {CERT_TYPES.map(t => (
              <button key={t} onClick={() => setMechCertType(t)} style={pillStyle(mechCertType === t)}>{t}</button>
            ))}
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", fontSize: 14, color: DS.text }}>
            <input type="checkbox" checked={rts} onChange={e => setRts(e.target.checked)} style={{ width: 18, height: 18 }} />
            Return-to-service authorization
          </label>
        </Section>
      </div>

      {/* Fixed bottom bar */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, display: "flex", gap: 10, padding: "12px 16px", background: DS.bgDeep, borderTop: `1px solid ${DS.border}`, zIndex: 100 }}>
        <BigButton label="Sign Entry" variant="primary" onClick={goSign} />
        <BigButton label="Print Entry" variant="ghost" onClick={goSign} />
      </div>
    </div>
  );
}

function Section({ n, title, open, setOpen, children }: { n: number; title: string; open: number | null; setOpen: (v: number | null) => void; children: React.ReactNode }) {
  const isOpen = open === n;
  return (
    <div style={{ background: "rgba(13,21,40,0.82)", border: `1px solid ${isOpen ? DS.electricBorder : DS.border}`, borderRadius: 12, overflow: "hidden" }}>
      <button onClick={() => setOpen(isOpen ? null : n)} style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 18px", background: "transparent", border: "none", cursor: "pointer", color: DS.text }}>
        <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontFamily: DS.fontMono, fontSize: 11, color: DS.electric }}>{String(n).padStart(2, "0")}</span>
          <span style={{ fontFamily: DS.fontUI, fontSize: 15, fontWeight: 600 }}>{title}</span>
        </span>
        <span style={{ color: DS.textMuted, transform: isOpen ? "rotate(90deg)" : "none", transition: "transform 0.2s" }}>›</span>
      </button>
      {isOpen && <div style={{ padding: "0 18px 18px" }}>{children}</div>}
    </div>
  );
}

function PartList({ parts, setParts, detailLabel, addLabel }: { parts: Part[]; setParts: React.Dispatch<React.SetStateAction<Part[]>>; detailLabel: string; addLabel: string }) {
  const upd = (i: number, k: keyof Part, v: string) => setParts(arr => arr.map((p, j) => j === i ? { ...p, [k]: v } : p));
  return (
    <>
      {parts.map((p, i) => (
        <div key={i} style={{ background: DS.navyMid, border: `1px solid ${DS.border}`, borderRadius: DS.radius, padding: 12, marginBottom: 10 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button onClick={() => setParts(arr => arr.filter((_, j) => j !== i))} style={delBtn}>×</button>
          </div>
          <input value={p.partNumber} onChange={e => upd(i, "partNumber", e.target.value)} placeholder="Part Number" style={{ ...inputStyle, height: 46, marginBottom: 8 }} />
          <input value={p.serialNumber} onChange={e => upd(i, "serialNumber", e.target.value)} placeholder="Serial Number" style={{ ...inputStyle, height: 46, marginBottom: 8 }} />
          <input value={p.description} onChange={e => upd(i, "description", e.target.value)} placeholder="Description" style={{ ...inputStyle, height: 46, marginBottom: 8 }} />
          <textarea value={p.details} onChange={e => upd(i, "details", e.target.value)} placeholder={detailLabel} style={{ ...inputStyle, minHeight: 60, padding: "10px 14px", resize: "vertical" }} />
        </div>
      ))}
      <BigButton label={addLabel} variant="ghost" onClick={() => setParts(arr => [...arr, emptyPart()])} />
    </>
  );
}

function TroubleshootPicker({ aircraftId, onClose, onPick }: { aircraftId?: number; onClose: () => void; onPick: (txt: string) => void }) {
  const qs = aircraftId ? `?aircraftId=${aircraftId}` : "";
  const { data: sessions = [] } = useQuery<any[]>({ queryKey: [`/api/troubleshoot${qs}`] });
  const completed = sessions.filter(s => s.status === "resolved");
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(2,4,8,0.85)", display: "flex", alignItems: "flex-end" }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxHeight: "70vh", overflowY: "auto", background: DS.navyMid, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, border: `1px solid ${DS.electricBorder}` }}>
        <div style={{ fontFamily: DS.fontDisplay, fontSize: 16, color: DS.electric, marginBottom: 14 }}>Resolved Troubleshooting</div>
        {completed.length === 0 && <div style={{ color: DS.textMuted, fontSize: 14 }}>No resolved sessions for this aircraft.</div>}
        {completed.map(s => (
          <button key={s.id} onClick={() => onPick(`${s.symptom} — ${s.diagnosis}`)} style={{ display: "block", width: "100%", textAlign: "left", padding: "12px 14px", marginBottom: 8, background: DS.navy, border: `1px solid ${DS.border}`, borderRadius: DS.radius, color: DS.text, cursor: "pointer", fontSize: 13 }}>
            {s.symptom}
          </button>
        ))}
        <div style={{ marginTop: 10 }}><BigButton label="Close" variant="ghost" onClick={onClose} /></div>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div style={{ fontFamily: DS.fontMono, fontSize: 10, letterSpacing: "0.16em", textTransform: "uppercase", color: DS.textMuted, marginBottom: 6 }}>{children}</div>;
}

const inputStyle: React.CSSProperties = {
  width: "100%", height: 50, background: DS.navy, border: `1px solid ${DS.border}`,
  borderRadius: DS.radiusSm, color: DS.text, fontSize: 15, padding: "0 14px", outline: "none",
  boxSizing: "border-box", fontFamily: DS.fontUI,
};
function pillStyle(active: boolean): React.CSSProperties {
  return {
    padding: "10px 16px", borderRadius: 20, cursor: "pointer", fontSize: 13, fontWeight: 600,
    background: active ? DS.electric : "transparent", color: active ? DS.bg : DS.textMuted,
    border: `1.5px solid ${active ? DS.electric : DS.borderMid}`,
  };
}
const delBtn: React.CSSProperties = {
  width: 32, height: 32, borderRadius: 8, background: DS.redDim, border: `1px solid ${DS.red}`,
  color: DS.red, fontSize: 18, cursor: "pointer", flexShrink: 0,
};
