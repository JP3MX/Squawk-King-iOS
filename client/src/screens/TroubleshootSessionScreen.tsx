import { useState, useEffect, useRef } from "react";
import { useScreenStack } from "@/lib/screenStack";
import { apiRequest } from "@/lib/queryClient";
import { DS } from "@/lib/ds";
import { BigButton } from "@/components/BigButton";
import { SectionHeader } from "@/components/SectionHeader";
import MaintenanceDisclaimer from "@/components/MaintenanceDisclaimer";
import CaseNumberBadge from "@/components/CaseNumberBadge";

interface AiStep {
  likelyCause: string;
  nextStep: string;
  whyThisStep?: string;
  system?: string;
  severity?: string;
  sessionComplete?: boolean;
  resolution?: string;
  partsThatMayBeNeeded?: string[];
}
type Turn = { role: "ai" | "mechanic"; content: string };

function parseStoredHistory(resolution: string): Turn[] {
  try {
    const parsed = JSON.parse(resolution);
    if (parsed?.log && Array.isArray(parsed.log)) return parsed.log;
    if (Array.isArray(parsed)) return parsed.map((s: string) => ({ role: "ai" as const, content: s }));
  } catch { /* legacy text */ }
  return [];
}

export function TroubleshootSessionScreen() {
  const { params, push, pop } = useScreenStack();
  const { symptom, tailNumber, aircraftType, aircraftId, sessionId, readOnly } = params as any;
  const isArchive = Boolean(readOnly && sessionId);

  const [history, setHistory] = useState<Turn[]>([]);
  const [current, setCurrent] = useState<AiStep | null>(null);
  const [finding, setFinding] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [caseNumber, setCaseNumber] = useState<string | null>((params as any).caseNumber ?? null);
  const started = useRef(false);

  const analyze = async (hist: Turn[]) => {
    setLoading(true); setError(null);
    try {
      const res = await apiRequest("POST", "/api/troubleshoot/analyze", {
        symptom, tailNumber, aircraftType, history: hist,
      });
      const ai: AiStep = await res.json();
      setCurrent(ai);
      setHistory(h => [...h, { role: "ai", content: `${ai.likelyCause} → ${ai.nextStep}` }]);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (isArchive) {
      apiRequest("GET", `/api/troubleshoot/${sessionId}`)
        .then(res => res.json())
        .then((s: any) => {
          setCaseNumber(s.caseNumber ?? null);
          const log = parseStoredHistory(s.resolution);
          setHistory(log);
          setCurrent({
            likelyCause: s.diagnosis,
            nextStep: log.length ? "Review the session log below." : "No step log recorded.",
            system: s.system,
            severity: s.severity,
            sessionComplete: s.status === "resolved",
            resolution: typeof s.resolution === "string" ? s.diagnosis : undefined,
          });
          setSaved(true);
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => setLoading(false));
      return;
    }

    analyze([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submitFinding = () => {
    if (!finding.trim()) return;
    const next = [...history, { role: "mechanic" as const, content: finding.trim() }];
    setHistory(next);
    setFinding("");
    analyze(next);
  };

  const addStepToLogbook = (stepText: string) => {
    push("logbook_entry", {
      aircraftId, tailNumber, aircraftType,
      prefillWork: stepText,
      prefillSteps: [stepText],
    });
  };

  const saveSession = async (resolved: boolean) => {
    try {
      const res = await apiRequest("POST", "/api/troubleshoot", {
        tailNumber: tailNumber || "Unknown",
        aircraftType: aircraftType || "Unknown",
        aircraftId: aircraftId ?? null,
        symptom: symptom || "",
        system: current?.system || "ATA 20 — Standard Practices — Airframe",
        diagnosis: current?.likelyCause || "",
        resolution: JSON.stringify({ log: history, resolution: current?.resolution ?? null }),
        severity: current?.severity || "info",
        status: resolved ? "resolved" : "open",
      });
      const savedSession = await res.json();
      setCaseNumber(savedSession.caseNumber ?? null);
      setSaved(true);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const sevColor = current?.severity === "critical" ? DS.red : current?.severity === "warning" ? DS.amber : DS.electric;

  return (
    <div style={{ minHeight: "100dvh", background: DS.bg, color: DS.text, fontFamily: DS.fontUI, paddingBottom: 28 }}>
      <div style={{ paddingTop: 64, padding: "64px 20px 8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginLeft: 70 }}>
          <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.18em", color: DS.electric }}>
            {isArchive ? "PAST SESSION" : "ACTIVE DIAGNOSIS"}
          </div>
          {!isArchive && (
            <button onClick={() => saveSession(false)} style={saveBtn} disabled={saved}>
              {saved ? "SAVED" : "SAVE"}
            </button>
          )}
        </div>
        <div style={{ fontFamily: DS.fontMono, fontSize: 12, color: DS.textMuted, marginTop: 6 }}>
          {tailNumber || "—"} | {aircraftType || "—"}{current?.system ? ` | ${current.system}` : ""}
        </div>
        {caseNumber && (
          <div style={{ marginTop: 8 }}><CaseNumberBadge caseNumber={caseNumber} /></div>
        )}
      </div>

      <div style={{ padding: "0 20px" }}>
        {/* IA avatar / thinking */}
        <div style={{ display: "flex", justifyContent: "center", margin: "16px 0 20px" }}>
          <div style={{
            width: 64, height: 64, borderRadius: "50%", background: DS.electricDim,
            border: `2px solid ${sevColor}`, display: "flex", alignItems: "center", justifyContent: "center",
            animation: loading ? "pulseGlow 1.2s ease-in-out infinite" : "none", color: sevColor,
            fontFamily: DS.fontDisplay, fontWeight: 700, fontSize: 13,
          }}>
            {loading ? "···" : "IA"}
          </div>
        </div>

        {loading && (
          <div style={{ textAlign: "center", fontFamily: DS.fontMono, fontSize: 12, color: DS.electric, letterSpacing: "0.2em", marginBottom: 16 }}>
            ANALYZING...
          </div>
        )}

        {error && (
          <div style={{ background: DS.redDim, border: `1px solid ${DS.red}`, borderRadius: DS.radius, padding: "12px 16px", color: DS.red, fontSize: 13, marginBottom: 16 }}>
            {error}
          </div>
        )}

        {current && !loading && (
          <>
            <Panel label="Likely Cause" color={sevColor}>{current.likelyCause}</Panel>
            {!current.sessionComplete && (
              <Panel label="Next Inspection Step" color={DS.electric}>
                {current.nextStep}
                {current.whyThisStep && (
                  <div style={{ marginTop: 8, fontSize: 12, color: DS.textMuted, fontStyle: "italic" }}>
                    {current.whyThisStep}
                  </div>
                )}
                {!isArchive && (
                  <div style={{ marginTop: 12 }}>
                    <BigButton
                      label="Add Step to Logbook"
                      variant="ghost"
                      onClick={() => addStepToLogbook(`${current.likelyCause} — ${current.nextStep}`)}
                    />
                  </div>
                )}
              </Panel>
            )}

            {current.sessionComplete ? (
              <>
                {current.resolution && (
                  <Panel label="Resolution" color={DS.green}>{current.resolution}</Panel>
                )}
                {current.partsThatMayBeNeeded && current.partsThatMayBeNeeded.length > 0 && (
                  <Panel label="Parts That May Be Needed" color={DS.electric}>
                    {current.partsThatMayBeNeeded.join(", ")}
                  </Panel>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
                  <BigButton label="Add to Logbook" variant="primary"
                    onClick={() => push("logbook_entry", {
                      aircraftId, tailNumber, aircraftType,
                      prefillWork: current.resolution,
                      prefillSteps: history.filter(t => t.role === "ai").map(t => t.content),
                    })}
                  />
                  {isArchive
                    ? <BigButton label="Close" variant="ghost" onClick={pop} />
                    : <BigButton label="Save & Close" variant="ghost" onClick={async () => { await saveSession(true); pop(); }} />
                  }
                </div>
              </>
            ) : !isArchive ? (
              <>
                <div style={{ margin: "8px 0" }}>
                  <SectionHeader label="What did you find?" />
                </div>
                <textarea
                  value={finding}
                  onChange={e => setFinding(e.target.value)}
                  placeholder="Describe what you observed..."
                  style={{
                    width: "100%", minHeight: 90, padding: "12px 14px", resize: "vertical",
                    background: DS.navy, border: `1px solid ${DS.borderAccent}`, borderRadius: DS.radius,
                    color: DS.text, fontSize: 14, fontFamily: DS.fontUI, outline: "none", boxSizing: "border-box", marginBottom: 12,
                  }}
                />
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <BigButton label="Continue Diagnosis  →" variant="primary" onClick={submitFinding} disabled={!finding.trim()} />
                  <BigButton label="Issue Resolved  ✓" variant="success" onClick={() => saveSession(true)} />
                </div>
              </>
            ) : (
              <BigButton label="Close" variant="ghost" onClick={pop} />
            )}
          </>
        )}

        {/* Session log */}
        <MaintenanceDisclaimer compact style={{ marginTop: 24 }} />

        {history.length > 0 && (
          <div style={{ marginTop: 28 }}>
            <SectionHeader label="Session Log" />
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
              {history.map((t, i) => (
                <div key={i} style={{
                  fontSize: 13, padding: "10px 14px", borderRadius: DS.radius,
                  background: t.role === "ai" ? DS.electricDim : DS.navyMid,
                  border: `1px solid ${t.role === "ai" ? DS.electricBorder : DS.border}`,
                  color: t.role === "ai" ? DS.text : DS.textMuted,
                }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                    <span style={{ fontFamily: DS.fontMono, fontSize: 10, letterSpacing: "0.1em", color: t.role === "ai" ? DS.electric : DS.textMuted }}>
                      {t.role === "ai" ? "IA" : "YOU"}
                    </span>
                    {t.role === "ai" && (
                      <button
                        onClick={() => addStepToLogbook(t.content)}
                        style={{
                          background: "transparent", border: `1px solid ${DS.electricBorder}`,
                          borderRadius: 6, color: DS.electric, fontSize: 10, padding: "4px 8px",
                          cursor: "pointer", fontFamily: DS.fontMono, letterSpacing: "0.08em", flexShrink: 0,
                        }}
                      >
                        + LOGBOOK
                      </button>
                    )}
                  </div>
                  <div style={{ marginTop: 4 }}>{t.content}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Panel({ label, color, children }: { label: string; color: string; children: React.ReactNode }) {
  return (
    <div style={{ background: "rgba(13,21,40,0.82)", border: `1px solid ${color}`, borderRadius: 12, padding: "16px 18px", marginBottom: 14 }}>
      <div style={{ fontFamily: DS.fontMono, fontSize: 10, letterSpacing: "0.2em", textTransform: "uppercase", color, marginBottom: 8 }}>
        {label}
      </div>
      <div style={{ fontSize: 16, lineHeight: 1.5, color: DS.text }}>{children}</div>
    </div>
  );
}

const saveBtn: React.CSSProperties = {
  background: "transparent", border: `1px solid ${DS.electricBorder}`, borderRadius: DS.radiusSm,
  color: DS.electric, fontFamily: DS.fontMono, fontSize: 11, padding: "6px 12px", cursor: "pointer", letterSpacing: "0.1em",
};
