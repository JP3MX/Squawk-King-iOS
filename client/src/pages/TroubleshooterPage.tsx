import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Zap, ChevronLeft, Plane, Activity, Wrench, Shield, BookOpen,
  Settings, Bell, BarChart2, LogOut, Home, AlertTriangle,
  CheckCircle, FileText, RefreshCw, Cpu, X
} from "lucide-react";
import Cessna3D from "@/components/Cessna3D";
import MaintenanceDisclaimer from "@/components/MaintenanceDisclaimer";
import CaseNumberBadge from "@/components/CaseNumberBadge";
import CaseLookup from "@/components/CaseLookup";
import aircraftIllustration from "@assets/aircraft_illustration.jpg";
import type { TroubleshootSession } from "@shared/schema";

// ── Diagnostic engine ──────────────────────────────────────────
const DIAGNOSTIC_ENGINE: Record<string, {
  system: string; diagnosis: string; severity: "info" | "warning" | "critical"; resolution: string[];
}> = {
  "rough engine": {
    system: "engine", severity: "warning",
    diagnosis: "Rough running engine typically indicates ignition issues (fouled plugs, lead fouling), carburetor icing, fuel/air mixture imbalance, or magneto degradation.",
    resolution: [
      "Apply full carburetor heat — monitor for RPM drop then recovery",
      "Lean mixture to peak RPM for current altitude and power setting",
      "Cycle ignition: test on LEFT mag only, then RIGHT mag only — RPM drop >125 RPM indicates ignition issue",
      "If RPM drop is uneven between mags, suspect fouled spark plug on the side with greater drop",
      "Check CHT and EGT gauges — abnormal cylinder is often coolest or hottest",
      "Increase power to 75% and run engine rich for 2–3 min to clear lead fouling",
      "If issue persists on ground, have A&P pull plugs for inspection before next flight",
    ],
  },
  "engine vibration": {
    system: "engine", severity: "warning",
    diagnosis: "Engine vibration can indicate propeller imbalance, engine mount deterioration, misfiring cylinder, or accessory looseness.",
    resolution: [
      "Note vibration characteristics: continuous/intermittent, speed-dependent, power-dependent",
      "Perform engine run-up — check if vibration changes with power settings",
      "Check CHTs for uneven distribution (dead cylinder = cold CHT)",
      "Verify prop spinner and blade attachment security during preflight",
      "Inspect engine mount bolts for security and rubber mount for cracks",
      "Have propeller dynamically balanced",
      "Grounded: have A&P perform cylinder compression check",
    ],
  },
  "oil pressure": {
    system: "engine", severity: "critical",
    diagnosis: "Low oil pressure is a critical emergency. It indicates oil system failure, low oil level, oil pump failure, or pressure sensor malfunction.",
    resolution: [
      "IMMEDIATE: Reduce power to minimum required for flight",
      "Land as soon as practicable — do not delay",
      "Monitor for oil temperature rise (confirms actual oil problem vs. sensor failure)",
      "Check oil temperature — if also rising, engine failure is imminent",
      "Declare emergency if necessary (squawk 7700)",
      "After landing: do NOT restart engine until A&P inspects oil system",
      "Check oil level, look for external leaks or oil on belly",
    ],
  },
  "fuel smell": {
    system: "fuel", severity: "warning",
    diagnosis: "Fuel odor in cockpit indicates a fuel system leak, loose fuel cap, cracked fuel vent line, or carburetor overflow.",
    resolution: [
      "Check fuel caps are securely locked — look for visible fuel seepage around caps",
      "Inspect fuel vent lines for cracks or disconnection",
      "Look for wet stains on belly or underside of wings near fuel caps",
      "Check carburetor bowl drain for overflow",
      "If smell persists in flight — crack cabin door/window, avoid ignition sources",
      "Land as soon as practicable if fuel smell does not subside",
      "Post-flight: have A&P inspect entire fuel system before next flight",
    ],
  },
  "landing gear": {
    system: "landing-gear", severity: "critical",
    diagnosis: "Landing gear malfunction is a critical emergency. This includes gear not extending, not indicating down/locked, or asymmetric indication.",
    resolution: [
      "Recycle gear handle — attempt normal extension again",
      "Check circuit breakers for landing gear system",
      "Attempt manual/emergency gear extension per POH procedure",
      "Fly slow-speed pass by tower or have another aircraft do visual check",
      "Declare emergency with ATC (squawk 7700) and request emergency services standby",
      "Review POH emergency procedures for your specific aircraft",
    ],
  },
  "avionics": {
    system: "avionics", severity: "info",
    diagnosis: "Avionics issues typically stem from power bus problems, blown fuses, failed voltage regulator, or individual unit failure.",
    resolution: [
      "Check all circuit breakers — cycle any tripped breakers once",
      "Verify avionics master switch is ON",
      "Check alternator output (ammeter/loadmeter)",
      "Cycle individual units OFF then ON to reset",
      "For GPS issues, verify antenna connection and database currency",
      "Switch to backup radio/navigation if available",
    ],
  },
  "electrical": {
    system: "electrical", severity: "warning",
    diagnosis: "Electrical system issues include alternator failure, battery depletion, wiring faults, or bus issues.",
    resolution: [
      "Check ammeter/loadmeter — negative reading = alternator not charging",
      "Check alternator field circuit breaker — reset if tripped",
      "Turn off all non-essential electrical equipment to preserve battery",
      "Land as soon as practicable — battery duration typically 30–60 min",
      "After landing: have A&P test alternator output and voltage regulator",
    ],
  },
  "stall": {
    system: "airframe", severity: "warning",
    diagnosis: "Stall warning activation or actual stall indicates flight at or beyond critical angle of attack.",
    resolution: [
      "Immediate stall recovery: lower nose to reduce AoA, apply full power, wings level",
      "Do NOT pull back — maintain recovery attitude until airspeed builds",
      "Check for ice on wing surfaces before flight in IMC or cold conditions",
      "Verify weight and balance is within limits for current loading",
    ],
  },
  "brake": {
    system: "landing-gear", severity: "warning",
    diagnosis: "Brake issues include sponginess (air in lines), brake fade (overheating), dragging brake (stuck caliper), or complete failure.",
    resolution: [
      "Test brakes before taxi — pump to restore pressure if spongy",
      "Avoid heavy braking — use aerodynamic braking during landing roll",
      "If brakes feel grabby or dragging, inspect brake pads for glazing",
      "Check brake fluid level in reservoir",
      "Have A&P inspect brake system for air in hydraulic lines if spongy",
    ],
  },
  "default": {
    system: "airframe", severity: "info",
    diagnosis: "Symptom entered does not match a specific pattern. A general inspection of all aircraft systems is recommended. Consult your aircraft POH and applicable maintenance manuals.",
    resolution: [
      "Document the exact symptoms: when it occurred, conditions, frequency",
      "Review aircraft logbook for recent maintenance that may be related",
      "Consult aircraft Pilot's Operating Handbook (POH) for abnormal procedure",
      "Contact your local A&P mechanic with detailed symptom description",
      "Do not fly until the symptom is investigated and cleared by qualified personnel",
    ],
  },
};

function matchSymptom(symptom: string) {
  const lower = symptom.toLowerCase();
  const keys = Object.keys(DIAGNOSTIC_ENGINE).filter(k => k !== "default");
  for (const key of keys) { if (lower.includes(key)) return DIAGNOSTIC_ENGINE[key]; }
  if (lower.includes("rough") || lower.includes("misfire") || lower.includes("sputt")) return DIAGNOSTIC_ENGINE["rough engine"];
  if (lower.includes("vibrat") || lower.includes("shake") || lower.includes("shudder")) return DIAGNOSTIC_ENGINE["engine vibration"];
  if (lower.includes("oil") || lower.includes("pressure")) return DIAGNOSTIC_ENGINE["oil pressure"];
  if (lower.includes("fuel") || lower.includes("smell") || lower.includes("vapor")) return DIAGNOSTIC_ENGINE["fuel smell"];
  if (lower.includes("gear") || lower.includes("extend") || lower.includes("retract")) return DIAGNOSTIC_ENGINE["landing gear"];
  if (lower.includes("radio") || lower.includes("gps") || lower.includes("nav") || lower.includes("com ")) return DIAGNOSTIC_ENGINE["avionics"];
  if (lower.includes("electric") || lower.includes("alternator") || lower.includes("battery")) return DIAGNOSTIC_ENGINE["electrical"];
  if (lower.includes("stall") || lower.includes("buffet")) return DIAGNOSTIC_ENGINE["stall"];
  if (lower.includes("brake") || lower.includes("pedal")) return DIAGNOSTIC_ENGINE["brake"];
  return DIAGNOSTIC_ENGINE["default"];
}

const SEV_COLOR = { info: "#22c55e", warning: "#f59e0b", critical: "#ef4444" };
const SEV_BG    = { info: "rgba(34,197,94,0.08)", warning: "rgba(245,158,11,0.08)", critical: "rgba(239,68,68,0.08)" };
const SEV_BORDER= { info: "rgba(34,197,94,0.2)", warning: "rgba(245,158,11,0.2)", critical: "rgba(239,68,68,0.25)" };

type Step = "input" | "analyzing" | "result";

const NAV = [
  { id: "home",         icon: Home,     label: "Home",      path: "/home" },
  { id: "dashboard",    icon: Activity, label: "Dashboard", path: "/dashboard" },
  { id: "diagnostics",  icon: Wrench,   label: "Full Diag", path: "/diagnostics" },
  { id: "troubleshoot", icon: Zap,      label: "Flash Diag",path: "/troubleshooter" },
  { id: "logbook",      icon: BookOpen, label: "Logbook",   path: "/logbook" },
  { id: "compliance",   icon: Shield,   label: "Compliance",path: "/dashboard" },
  { id: "analytics",    icon: BarChart2,label: "Analytics", path: "/dashboard" },
];

const QUICK_SYMPTOMS = [
  "Engine running rough", "Fuel smell in cockpit", "Low oil pressure",
  "Engine vibration", "Electrical failure", "Landing gear issue",
  "Avionics not responding", "Stall warning activated", "Spongy brakes",
];

export default function TroubleshooterPage() {
  const [, navigate] = useLocation();
  const { logout, user } = useAuth();
  const [activeNav, setActiveNav] = useState("troubleshoot");
  const [tailNumber, setTailNumber] = useState("N12345");
  const [aircraftType, setAircraftType] = useState("Cessna 172S");
  const [symptomText, setSymptomText] = useState("");
  const [diagStep, setDiagStep] = useState<Step>("input");
  const [currentDiag, setCurrentDiag] = useState<typeof DIAGNOSTIC_ENGINE.default | null>(null);
  const [viewingSession, setViewingSession] = useState<TroubleshootSession | null>(null);
  const [currentCaseNumber, setCurrentCaseNumber] = useState<string | null>(null);

  const { data: history = [] } = useQuery<TroubleshootSession[]>({ queryKey: ["/api/troubleshoot"] });

  const createMutation = useMutation({
    mutationFn: (data: object) => apiRequest("POST", "/api/troubleshoot", data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/troubleshoot"] }),
  });

  const resolveMutation = useMutation({
    mutationFn: (id: number) => apiRequest("PATCH", `/api/troubleshoot/${id}/resolve`, {}),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/troubleshoot"] }),
  });

  const [aiPowered, setAiPowered] = useState<boolean | null>(null);

  async function runDiagnosis() {
    if (!symptomText.trim()) return;
    setDiagStep("analyzing");
    diagnoseMutation.mutate({ symptom: symptomText, tailNumber, aircraftType });
  }

  const diagnoseMutation = useMutation({
    mutationFn: async (data: { symptom: string; tailNumber: string; aircraftType: string }) => {
      const res = await apiRequest("POST", "/api/troubleshoot/diagnose", data);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Diagnosis failed");
      return json;
    },
    onSuccess: (data) => {
      // Map AI response to local display format
      const ai = data.ai ?? {};
      const mapped = {
        system: data.system ?? "unknown",
        diagnosis: ai.mostLikelyCause ?? data.diagnosis ?? "See details below",
        why: ai.why ?? "",
        resolution: (() => {
          try { return JSON.parse(data.resolution); } catch { return [data.resolution]; }
        })(),
        severity: data.severity ?? "warning",
        logbookNote: ai.logbookNote ?? "",
        aiEnabled: data.aiEnabled !== false,
      };
      setCurrentDiag(mapped as any);
      setCurrentCaseNumber(data.caseNumber ?? null);
      setDiagStep("result");
      queryClient.invalidateQueries({ queryKey: ["/api/troubleshoot"] });
    },
    onError: (err: any) => {
      setCurrentDiag({ system: "unknown", diagnosis: err.message, resolution: [], severity: "warning", why: "", logbookNote: "", aiEnabled: false } as any);
      setDiagStep("result");
    },
  });

  function reset() {
    setDiagStep("input");
    setCurrentDiag(null);
    setSymptomText("");
    setViewingSession(null);
    setCurrentCaseNumber(null);
  }

  return (
    <div className="app-shell">
      <div className="cockpit-bg"/>

      {/* ── SIDEBAR ── */}
      <aside className="sidebar">
        <div className="sidebar-logo" onClick={() => navigate("/")}>
          <svg viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="8" fill="rgba(200,150,30,0.18)" stroke="rgba(200,150,30,0.5)" strokeWidth="1.2"/>
            <path d="M8 18 L18 8 L28 18" stroke="#f0b429" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            <path d="M11 23 L25 23" stroke="#f0b429" strokeWidth="1.2" strokeLinecap="round" opacity="0.6"/>
          </svg>
        </div>
        <div className="sidebar-sep"/>
        {NAV.map(item => (
          <button key={item.id} data-testid={`nav-${item.id}`}
            className={`sidebar-btn ${activeNav === item.id ? "active" : ""}`}
            onClick={() => { setActiveNav(item.id); navigate(item.path); }}
            title={item.label}
          >
            <item.icon size={17}/>
            <span className="sidebar-tooltip">{item.label}</span>
          </button>
        ))}
        <div style={{ flex: 1 }}/>
        <div className="sidebar-sep"/>
        <button className="sidebar-btn"><Bell size={16}/></button>
        <button className="sidebar-btn"><Settings size={16}/></button>
        <button className="sidebar-btn" onClick={() => logout()}><LogOut size={15}/></button>
      </aside>

      {/* ── MAIN: Two-panel layout matching the video exactly ── */}
      <main className="main-content">

        {/* Topbar */}
        <div className="topbar">
          <div className="topbar-title">
            <Zap size={15} style={{ color: "var(--gold-bright)" }}/>
            Troubleshooting mode
            <span className="topbar-badge">LIVE</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 11, color: "var(--text-secondary)", fontFamily: "var(--font-display)" }}>
              {tailNumber} · {aircraftType}
            </span>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg, var(--gold-bright), var(--gold))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700, color: "#0d1117" }}>J</div>
          </div>
        </div>

        {/* Two-row layout: top = photo hero, bottom = diagram + input */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, padding: "10px 14px", overflow: "hidden", minHeight: 0 }}>

          {/* ── TOP: Aircraft photo with data overlay (matches video top tablet) ── */}
          <div style={{ height: "calc(52vh - 44px)", flexShrink: 0, display: "flex", gap: 8, overflow: "hidden" }}>

            {/* History sidebar */}
            <div style={{ width: 200, flexShrink: 0, background: "rgba(13,17,23,0.85)", borderRadius: 10, border: "1px solid rgba(255,255,255,0.07)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ padding: "10px 12px 6px", fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", fontFamily: "var(--font-display)" }}>Diagnostic History</div>
              <div style={{ padding: "0 8px 8px" }}>
                <CaseLookup compact onSelect={session => { setViewingSession(session); setDiagStep("input"); }} />
              </div>
              <div className="scroll-y" style={{ flex: 1, padding: "0 8px" }}>
                {history.length === 0 ? (
                  <div style={{ fontSize: 11, color: "var(--text-muted)", textAlign: "center", padding: "20px 8px", lineHeight: 1.5 }}>No diagnostics yet. Enter a symptom below.</div>
                ) : history.map(session => (
                  <button key={session.id}
                    data-testid={`history-${session.id}`}
                    onClick={() => setViewingSession(session)}
                    style={{
                      display: "block", width: "100%", textAlign: "left",
                      padding: "8px 10px", marginBottom: 5, borderRadius: 6,
                      background: viewingSession?.id === session.id ? "rgba(200,150,30,0.1)" : "rgba(255,255,255,0.02)",
                      border: `1px solid ${viewingSession?.id === session.id ? "rgba(200,150,30,0.3)" : "rgba(255,255,255,0.05)"}`,
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3, gap: 6 }}>
                      <span style={{ fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700, color: (SEV_COLOR as any)[session.severity], textTransform: "uppercase" }}>{session.severity}</span>
                      {session.caseNumber && <CaseNumberBadge caseNumber={session.caseNumber} size="sm" />}
                    </div>
                    <div style={{ fontSize: 9, color: "var(--text-muted)", marginBottom: 3 }}>{session.createdAt?.split("T")[0]}</div>
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.8)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session.symptom}</div>
                    <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 3 }}>
                      <span className={`status-dot ${session.status === "resolved" ? "ok" : "warning"}`} style={{ width: 5, height: 5 }}/>
                      <span style={{ fontSize: 9, color: "var(--text-muted)", textTransform: "capitalize" }}>{session.status}</span>
                    </div>
                  </button>
                ))}
              </div>
              <div style={{ padding: "8px" }}>
                <button data-testid="btn-new-diag" onClick={reset} className="btn-gold" style={{ width: "100%", justifyContent: "center", fontSize: 10 }}>
                  <Zap size={10}/> New Diagnostic
                </button>
              </div>
            </div>

            {/* Main 3D Aircraft panel */}
            <div style={{ flex: 1, position: "relative", borderRadius: 10, overflow: "hidden", background: "radial-gradient(ellipse 80% 60% at 50% 40%, #0a1628 0%, #000810 100%)" }}>
              <Cessna3D width="100%" height="100%" showSwitcher={true} defaultAircraft="piper" />

              {/* Data overlay RIGHT */}
              <div className="data-overlay">
                <div className="data-section-title">Engine</div>
                <div className="data-row"><span className="data-label">AD</span><span className="data-val gold">41.0</span></div>
                <div className="data-row"><span className="data-label">Total Frame</span><span className="data-val">1,336</span></div>
                <div className="data-row"><span className="data-label">Prop</span><span className="data-val green">33 hr</span></div>
                <div className="data-row"><span className="data-label">Status</span><span className="data-val green">NOMINAL</span></div>

                <div className="data-section-title">Airframe</div>
                <div className="data-row"><span className="data-label">Total hrs</span><span className="data-val gold">14 hr</span></div>
                <div className="data-row"><span className="data-label">Inspected</span><span className="data-val green">1.0</span></div>
                <div className="data-row"><span className="data-label">Total Frame</span><span className="data-val">12 hr</span></div>
                <div className="data-row"><span className="data-label">Turbulence</span><span className="data-val">3.5 h</span></div>
                <div className="data-row"><span className="data-label">Total Found</span><span className="data-val">2.3 h</span></div>
                <div className="data-row"><span className="data-label">Prop</span><span className="data-val">11.0 h</span></div>
                <div className="data-row"><span className="data-label">Total Time</span><span className="data-val">20 hr</span></div>
              </div>
            </div>
          </div>

          {/* ── BOTTOM: Diagram + input panel (matches video bottom tablet) ── */}
          <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 8, overflow: "hidden" }}>

            {/* Diagram panel (light bg like video) */}
            <div style={{ flex: "0 0 45%", minWidth: 0, position: "relative", borderRadius: 10, overflow: "hidden", background: "#e8edf2" }}>
              <img src={aircraftIllustration} alt="Aircraft diagram"
                style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center", padding: "12px 120px 12px 12px" }}/>

              {/* Header */}
              <div style={{ position: "absolute", top: 8, left: 12, fontSize: 13, fontFamily: "var(--font-display)", fontWeight: 700, color: "#1a2030", letterSpacing: "0.05em" }}>Troubleshooting mode</div>

              {/* Gold ? marker */}
              <div className="gold-marker" style={{ left: "42%", top: "45%", transform: "translate(-50%, -50%)" }}>?</div>

              {/* Diagram labels with connectors */}
              {[
                { text: "System\nAssessment", top: "15%", left: "64%" },
                { text: "Fuel System", top: "35%", left: "67%" },
              ].map((l, i) => (
                <div key={i} style={{
                  position: "absolute", top: l.top, left: l.left,
                  background: "rgba(255,255,255,0.92)", border: "1px solid rgba(0,0,0,0.1)",
                  padding: "3px 8px", borderRadius: 4,
                  fontSize: 10, fontFamily: "var(--font-display)", fontWeight: 600, color: "#1a2030",
                  whiteSpace: "pre", boxShadow: "0 2px 6px rgba(0,0,0,0.1)",
                }}>{l.text}</div>
              ))}

              {/* Description text */}
              <div style={{
                position: "absolute", bottom: 10, left: 10, right: 10,
                fontSize: 10, color: "#3a4050", lineHeight: 1.5,
                fontFamily: "var(--font-body)",
              }}>
                Each click changes the system to focus on that particular component or part
              </div>

              {/* Right specs */}
              <div style={{
                position: "absolute", right: 0, top: 0, bottom: 0, width: 115,
                background: "rgba(13,17,23,0.82)", backdropFilter: "blur(8px)",
                borderLeft: "1px solid rgba(255,255,255,0.1)",
                padding: "10px 10px",
              }}>
                <div style={{ fontSize: 9, color: "var(--gold-bright)", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.1em", marginBottom: 6 }}>SYSTEM INFO</div>
                {[
                  { l: "Airframe", v: "3.5 hr" },
                  { l: "Fuel System", v: "OK" },
                  { l: "Basic Comp", v: "—" },
                  { l: "Fuel System", v: "1.1 Gal" },
                  { l: "Total Time", v: "11 hr" },
                ].map((r, i) => (
                  <div key={i} className="data-row" style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", paddingBottom: 4, marginBottom: 4 }}>
                    <span className="data-label" style={{ fontSize: 9 }}>{r.l}</span>
                    <span className="data-val" style={{ fontSize: 10 }}>{r.v}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Input / result panel */}
            <div className="scroll-y" style={{ flex: 1, padding: "14px", background: "rgba(13,17,23,0.7)", borderRadius: 10, border: "1px solid rgba(255,255,255,0.07)" }}>

              {/* Viewing history */}
              {viewingSession && (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
                    <button onClick={() => setViewingSession(null)} style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                      <ChevronLeft size={13}/> Back
                    </button>
                    {viewingSession.status === "open" && (
                      <button data-testid="btn-resolve"
                        onClick={() => resolveMutation.mutate(viewingSession.id)}
                        style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 5, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)", color: "var(--green)", fontSize: 11, cursor: "pointer", fontFamily: "var(--font-display)" }}>
                        <CheckCircle size={11}/> Mark Resolved
                      </button>
                    )}
                  </div>
                  <div className="panel" style={{ padding: 14, marginBottom: 10 }}>
                    {viewingSession.caseNumber && (
                      <div style={{ marginBottom: 8 }}><CaseNumberBadge caseNumber={viewingSession.caseNumber} /></div>
                    )}
                    <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Reported Symptom</div>
                    <div style={{ fontSize: 13, lineHeight: 1.5 }}>{viewingSession.symptom}</div>
                    <div style={{ display: "flex", gap: 14, marginTop: 8, fontSize: 10, color: "var(--text-secondary)" }}>
                      <span>{viewingSession.aircraftType} · {viewingSession.tailNumber}</span>
                      <span>System: {viewingSession.system}</span>
                    </div>
                  </div>
                  <div style={{ padding: 12, borderRadius: 8, background: (SEV_BG as any)[viewingSession.severity], border: `1px solid ${(SEV_BORDER as any)[viewingSession.severity]}`, marginBottom: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7 }}>
                      <AlertTriangle size={13} style={{ color: (SEV_COLOR as any)[viewingSession.severity] }}/>
                      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 11, color: (SEV_COLOR as any)[viewingSession.severity], textTransform: "uppercase" }}>{viewingSession.severity} — Root Cause</span>
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.6 }}>{viewingSession.diagnosis}</div>
                  </div>
                  <div className="panel" style={{ padding: 14 }}>
                    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 11, letterSpacing: "0.06em", marginBottom: 10 }}>RESOLUTION STEPS</div>
                    {(JSON.parse(viewingSession.resolution) as string[]).map((step, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, padding: "8px 10px", borderRadius: 6, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", marginBottom: 6 }}>
                        <div style={{ width: 20, height: 20, borderRadius: "50%", background: "rgba(200,150,30,0.12)", border: "1px solid rgba(200,150,30,0.25)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <span style={{ fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700, color: "var(--gold-bright)" }}>{i+1}</span>
                        </div>
                        <span style={{ fontSize: 12, lineHeight: 1.5 }}>{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Input form */}
              {!viewingSession && diagStep === "input" && (
                <div>
                  <div style={{ marginBottom: 14 }}>
                    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16, letterSpacing: "0.05em", marginBottom: 4 }}>SYMPTOM ENTRY</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>Describe what you're observing — Squawk King IA Flash Diagnostics will walk you through root cause analysis and resolution steps matched to FAA maintenance standards.</div>
                    <MaintenanceDisclaimer compact style={{ marginTop: 10 }} />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                    <div>
                      <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>TAIL NUMBER</label>
                      <input data-testid="input-tail" value={tailNumber} onChange={e => setTailNumber(e.target.value)} className="input-field"/>
                    </div>
                    <div>
                      <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>AIRCRAFT TYPE</label>
                      <input data-testid="input-type" value={aircraftType} onChange={e => setAircraftType(e.target.value)} className="input-field"/>
                    </div>
                  </div>

                  <textarea
                    data-testid="input-symptom"
                    value={symptomText}
                    onChange={e => setSymptomText(e.target.value)}
                    placeholder="Example: Engine running rough at cruise power with a slight fuel smell..."
                    rows={4}
                    className="input-field"
                    style={{ resize: "vertical", lineHeight: 1.6, marginBottom: 10 }}
                  />

                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 7, fontFamily: "var(--font-display)" }}>Common Symptoms</div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {QUICK_SYMPTOMS.map(chip => (
                        <button key={chip}
                          data-testid={`chip-${chip.toLowerCase().replace(/\s+/g, "-")}`}
                          onClick={() => setSymptomText(chip)}
                          style={{ padding: "4px 10px", borderRadius: 4, fontSize: 11, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-secondary)", cursor: "pointer" }}
                        >{chip}</button>
                      ))}
                    </div>
                  </div>

                  <button data-testid="btn-run"
                    onClick={runDiagnosis}
                    disabled={!symptomText.trim()}
                    className={symptomText.trim() ? "btn-gold" : ""}
                    style={{
                      width: "100%", padding: "12px", borderRadius: 7, fontSize: 13,
                      justifyContent: "center",
                      ...(symptomText.trim() ? {} : {
                        background: "rgba(255,255,255,0.04)",
                        border: "1px solid rgba(255,255,255,0.08)",
                        color: "rgba(255,255,255,0.25)",
                        fontFamily: "var(--font-display)", fontWeight: 700,
                        cursor: "default", display: "flex", alignItems: "center", gap: 8,
                      }),
                    }}
                  >
                    <Zap size={14}/> RUN FLASH DIAGNOSIS
                  </button>
                </div>
              )}

              {/* Analyzing */}
              {!viewingSession && diagStep === "analyzing" && (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 300 }}>
                  <div style={{ position: "relative", width: 64, height: 64, marginBottom: 20 }}>
                    <div style={{ width: 64, height: 64, borderRadius: "50%", border: "2px solid rgba(200,150,30,0.2)", borderTop: "2px solid var(--gold-bright)", animation: "spin 1s linear infinite" }}/>
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Cpu size={22} style={{ color: "var(--gold-bright)" }}/>
                    </div>
                  </div>
                  <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14, letterSpacing: "0.08em", color: "var(--gold-bright)", marginBottom: 8 }}>ANALYZING SYMPTOM...</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", textAlign: "center", lineHeight: 1.6 }}>Cross-referencing FAA maintenance standards...</div>
                </div>
              )}

              {/* Result */}
              {!viewingSession && diagStep === "result" && currentDiag && (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <CheckCircle size={15} style={{ color: "var(--green)" }}/>
                      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14, letterSpacing: "0.06em" }}>DIAGNOSTIC COMPLETE</span>
                      {currentCaseNumber && <CaseNumberBadge caseNumber={currentCaseNumber} />}
                      {aiPowered === true && (
                        <span style={{ fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.12em", color: "#60a5fa", background: "rgba(96,165,250,0.12)", border: "1px solid rgba(96,165,250,0.3)", padding: "2px 7px", borderRadius: 4 }}>AI-POWERED</span>
                      )}
                      {aiPowered === false && (
                        <span style={{ fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.12em", color: "var(--text-muted)", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", padding: "2px 7px", borderRadius: 4 }}>DEMO MODE</span>
                      )}
                    </div>
                    <button data-testid="btn-reset" onClick={reset} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 5, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "var(--text-secondary)", fontSize: 11, cursor: "pointer", fontFamily: "var(--font-display)" }}>
                      <RefreshCw size={11}/> New
                    </button>
                  </div>

                  <div className="panel" style={{ padding: 12, marginBottom: 10 }}>
                    <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Reported Symptom</div>
                    <div style={{ fontSize: 13, lineHeight: 1.5 }}>{symptomText}</div>
                  </div>

                  <div style={{ padding: 12, borderRadius: 8, background: (SEV_BG as any)[currentDiag.severity], border: `1px solid ${(SEV_BORDER as any)[currentDiag.severity]}`, marginBottom: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7 }}>
                      <AlertTriangle size={13} style={{ color: (SEV_COLOR as any)[currentDiag.severity] }}/>
                      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 11, color: (SEV_COLOR as any)[currentDiag.severity], textTransform: "uppercase" }}>{currentDiag.severity} — Root Cause Analysis</span>
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.6 }}>{currentDiag.diagnosis}</div>
                    {(currentDiag as any).why && (
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", marginTop: 6, lineHeight: 1.5, borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: 7 }}>
                        {(currentDiag as any).why}
                      </div>
                    )}
                  </div>

                  <div className="panel" style={{ padding: 12, marginBottom: 12 }}>
                    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 11, letterSpacing: "0.06em", marginBottom: 10 }}>RESOLUTION STEPS</div>
                    {currentDiag.resolution.map((step, i) => (
                      <div key={i} style={{ display: "flex", gap: 10, padding: "8px 10px", borderRadius: 6, background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", marginBottom: 6 }}>
                        <div style={{ width: 20, height: 20, borderRadius: "50%", background: "rgba(200,150,30,0.12)", border: "1px solid rgba(200,150,30,0.25)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                          <span style={{ fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700, color: "var(--gold-bright)" }}>{i+1}</span>
                        </div>
                        <span style={{ fontSize: 12, lineHeight: 1.5 }}>{step}</span>
                      </div>
                    ))}
                  </div>

                  {/* Logbook note from AI */}
                  {(currentDiag as any).logbookNote && (
                    <div className="panel" style={{ padding: 12, marginBottom: 10 }}>
                      <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 10, letterSpacing: "0.08em", color: "var(--text-muted)", marginBottom: 6 }}>SUGGESTED LOGBOOK ENTRY</div>
                      <div style={{ fontSize: 12, lineHeight: 1.6, color: "rgba(255,255,255,0.6)", fontStyle: "italic" }}>{(currentDiag as any).logbookNote}</div>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8 }}>
                    <button data-testid="btn-log" onClick={() => navigate("/logbook")}
                      className="btn-gold" style={{ flex: 1, justifyContent: "center", fontSize: 11 }}>
                      <FileText size={12}/> Log in Maintenance Book
                    </button>
                    <button data-testid="btn-full-diag" onClick={() => navigate("/diagnostics")}
                      className="btn-outline" style={{ flex: 1, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                      <Wrench size={11}/> Full Diagnostics
                    </button>
                  </div>
                  <MaintenanceDisclaimer compact style={{ marginTop: 12 }} />
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
