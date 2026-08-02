import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import {
  Plane, Wrench, Zap, BookOpen, Shield, BarChart2, Settings,
  Bell, LogOut, Home, Activity, ChevronLeft, Download, CheckCircle
} from "lucide-react";
import aircraftHero from "@assets/aircraft_hero_real.jpg";
import aircraftIllustration from "@assets/aircraft_illustration.jpg";

const SYSTEMS = [
  { id: "airframe",   label: "Airframe",    icon: Plane,   status: "ok" },
  { id: "engine",     label: "Engine",      icon: Settings,status: "ok" },
  { id: "fuel",       label: "Fuel System", icon: Activity,status: "warning" },
  { id: "avionics",   label: "Avionics",    icon: Zap,     status: "ok" },
  { id: "prop",       label: "Propeller",   icon: Wrench,  status: "ok" },
  { id: "gear",       label: "Landing Gear",icon: Home,    status: "ok" },
  { id: "electrical", label: "Electrical",  icon: Zap,     status: "ok" },
  { id: "hydraulics", label: "Hydraulics",  icon: Activity,status: "ok" },
];

const SYSTEM_DATA: Record<string, {
  title: string;
  alerts: { type: string; msg: string }[];
  specs: { label: string; val: string; cls?: string }[];
  checklist: string[];
}> = {
  fuel: {
    title: "Fuel System Diagnostic",
    alerts: [
      { type: "warning", msg: "Fuel cap seal shows wear — replacement recommended" },
      { type: "warning", msg: "Carburetor heat function should be verified prior to flight" },
    ],
    specs: [
      { label: "Fuel Capacity",  val: "53 USG total",   cls: "gold" },
      { label: "Usable",         val: "50 USG",          cls: "gold" },
      { label: "Grade",          val: "100LL Avgas",     cls: "gold" },
      { label: "Boost Pump",     val: "Functional",      cls: "green" },
    ],
    checklist: [
      "Check fuel quantity in all tanks — verify caps are secure",
      "Drain gascolator and check for water/contamination",
      "Inspect fuel lines for chafing, kinks, or leaks",
      "Verify carburetor heat actuates freely",
      "Test boost pump operation and pressure",
      "Check fuel selector valve for smooth operation",
      "Inspect fuel vents for blockage",
    ],
  },
  engine: {
    title: "Engine Diagnostic",
    alerts: [],
    specs: [
      { label: "Engine",    val: "Lycoming O-360", cls: "gold" },
      { label: "TBO",       val: "2,000 hrs",      cls: "gold" },
      { label: "SMOH",      val: "336 hrs",        cls: "green" },
      { label: "Oil Type",  val: "AeroShell W80+", cls: "" },
    ],
    checklist: [
      "Check oil level — 6 to 8 quarts",
      "Inspect for oil leaks around rocker covers",
      "Check exhaust stacks for security and cracks",
      "Verify ignition leads are secure",
      "Inspect air filter for contamination",
      "Test magneto drop — max 125 RPM each side",
    ],
  },
  airframe: {
    title: "Airframe Diagnostic",
    alerts: [],
    specs: [
      { label: "Total Time",     val: "1,336 hrs", cls: "gold" },
      { label: "Annual Due",     val: "Dec 2026",  cls: "green" },
      { label: "Last 100-Hr",    val: "Jun 2026",  cls: "" },
      { label: "AD Compliance",  val: "Current",   cls: "green" },
    ],
    checklist: [
      "Inspect all control surfaces for security and travel",
      "Check wing attachment bolts for tightness",
      "Inspect windscreen and windows for cracks",
      "Verify all access panels are secured",
      "Check anti-collision and position lights",
      "Inspect static ports and pitot tube",
    ],
  },
};

function getSystemData(id: string) {
  return SYSTEM_DATA[id] ?? SYSTEM_DATA.engine;
}

const NAV = [
  { id: "home",         icon: Home,     label: "Home",        path: "/home" },
  { id: "dashboard",    icon: Activity, label: "Dashboard",   path: "/dashboard" },
  { id: "diagnostics",  icon: Wrench,   label: "Diagnostics", path: "/diagnostics" },
  { id: "troubleshoot", icon: Zap,      label: "Flash Diag",  path: "/troubleshooter" },
  { id: "logbook",      icon: BookOpen, label: "Logbook",     path: "/logbook" },
  { id: "compliance",   icon: Shield,   label: "Compliance",  path: "/dashboard" },
  { id: "analytics",    icon: BarChart2,label: "Analytics",   path: "/dashboard" },
];

// Diagram labels — matching connector lines in video
const DIAGRAM_LABELS = [
  { id: "engine",    text: "Engine",          top: "38%", left: "28%", lineX: 80,  lineY: 0 },
  { id: "fuel",      text: "Fuel System",     top: "28%", left: "55%", lineX: -60, lineY: 20 },
  { id: "prop",      text: "Propeller",       top: "55%", left: "8%",  lineX: 90,  lineY: -10 },
  { id: "airframe",  text: "Airframe",        top: "18%", left: "42%", lineX: 0,   lineY: 30 },
  { id: "avionics",  text: "Avionics",        top: "20%", left: "72%", lineX: -40, lineY: 30 },
  { id: "gear",      text: "Landing Gear",    top: "72%", left: "38%", lineX: 0,   lineY: -20 },
  { id: "electrical",text: "Electrical",      top: "65%", left: "60%", lineX: -30, lineY: -10 },
];

export default function DiagnosticsPage() {
  const [, navigate] = useLocation();
  const { logout } = useAuth();
  const [activeNav, setActiveNav] = useState("diagnostics");
  const [activeSystem, setActiveSystem] = useState("fuel");
  const [checkedItems, setCheckedItems] = useState<Set<number>>(new Set());

  const systemData = getSystemData(activeSystem);

  const toggleCheck = (i: number) => {
    setCheckedItems(prev => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  };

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

      {/* ── MAIN ── */}
      <main className="main-content">

        {/* Topbar */}
        <div className="topbar">
          <div className="topbar-title">
            <Wrench size={15} style={{ color: "var(--gold-bright)" }}/>
            Full Diagnostics
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button data-testid="btn-back" onClick={() => navigate("/dashboard")}
              style={{ background: "none", border: "none", color: "var(--text-secondary)", cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", gap: 4, fontFamily: "var(--font-display)" }}>
              <ChevronLeft size={14}/> Back
            </button>
            <span style={{ fontSize: 11, color: "var(--text-secondary)", fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>N12345 · Cessna 172S · Annual due: Dec 2026</span>
            <button data-testid="btn-export" className="btn-outline" style={{ fontSize: 11, padding: "5px 12px", display: "flex", alignItems: "center", gap: 5 }}>
              <Download size={11}/> Export PDF
            </button>
          </div>
        </div>

        {/* Content: two-panel layout like the video */}
        <div style={{ flex: 1, display: "flex", gap: 0, overflow: "hidden" }}>

          {/* Left system list */}
          <div style={{
            width: 200, flexShrink: 0,
            background: "rgba(13,17,23,0.9)",
            borderRight: "1px solid rgba(255,255,255,0.07)",
            display: "flex", flexDirection: "column", overflow: "hidden",
          }}>
            <div style={{ padding: "12px 14px 8px", fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", fontFamily: "var(--font-display)" }}>Aircraft Systems</div>
            <div className="scroll-y" style={{ flex: 1, padding: "0 8px 12px" }}>
              {SYSTEMS.map(s => (
                <button key={s.id} data-testid={`system-${s.id}`}
                  onClick={() => { setActiveSystem(s.id); setCheckedItems(new Set()); }}
                  className={`nav-list-item ${activeSystem === s.id ? "active" : ""}`}
                  style={{ width: "100%", textAlign: "left", border: "none" as any }}
                >
                  <span className={`status-dot ${s.status === "warning" ? "warning" : "ok"}`}/>
                  {s.label}
                </button>
              ))}
            </div>

            {/* Flash Diag CTA */}
            <div style={{ padding: "10px 8px", borderTop: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ fontSize: 10, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.06em", color: "var(--gold-bright)", marginBottom: 4 }}>FLASH DIAGNOSTICS</div>
              <div style={{ fontSize: 10.5, color: "var(--text-muted)", lineHeight: 1.5, marginBottom: 8 }}>Enter any symptom for instant AI-guided root cause analysis.</div>
              <button className="btn-gold" style={{ width: "100%", justifyContent: "center", fontSize: 10 }} onClick={() => navigate("/troubleshooter")}>
                <Zap size={10}/> Launch →
              </button>
            </div>
          </div>

          {/* Right content area */}
          <div className="scroll-y" style={{ flex: 1, padding: "16px 20px" }}>

            {/* System title */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 20, letterSpacing: "0.05em", display: "flex", alignItems: "center", gap: 10 }}>
                  {systemData.title}
                  <span className={`status-dot ${SYSTEMS.find(s=>s.id===activeSystem)?.status === "warning" ? "warning" : "ok"}`} style={{ width: 8, height: 8 }}/>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>Aircraft: N12345 · Cessna 172S · Annual due: Dec 2026</div>
              </div>
            </div>

            {/* AIRCRAFT DIAGRAM PANEL — matches bottom panel in video */}
            <div style={{
              borderRadius: 10, overflow: "hidden", marginBottom: 14,
              background: "#e8edf2", position: "relative",
              height: 220,
            }}>
              {/* Aircraft illustration/photo */}
              <img
                src={aircraftIllustration}
                alt="Aircraft diagram"
                style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "center", display: "block", padding: "10px 120px 10px 10px" }}
              />

              {/* System location label */}
              <div style={{
                position: "absolute", top: 10, left: 14,
                fontSize: 9, color: "#5a6070", fontFamily: "var(--font-display)",
                fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase",
              }}>
                System Location — {systemData.title.split(" ")[0].toUpperCase()} System
              </div>

              {/* Connector labels */}
              {DIAGRAM_LABELS.filter(l => l.id === activeSystem || l.id === "engine").map(label => (
                <div key={label.id} style={{
                  position: "absolute",
                  top: label.top, left: label.left,
                  background: "rgba(255,255,255,0.92)",
                  border: "1px solid rgba(0,0,0,0.12)",
                  padding: "3px 8px",
                  borderRadius: 4,
                  fontSize: 10,
                  fontFamily: "var(--font-display)",
                  fontWeight: 600,
                  color: "#1a2030",
                  whiteSpace: "nowrap",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.12)",
                }}>{label.text}</div>
              ))}

              {/* Gold question mark — like in the video */}
              <div className="gold-marker" style={{ left: "46%", top: "32%", transform: "translate(-50%, -50%)" }}>?</div>

              {/* Right specs overlay */}
              <div style={{
                position: "absolute", right: 0, top: 0, bottom: 0,
                width: 160, background: "rgba(13,17,23,0.82)",
                backdropFilter: "blur(8px)",
                borderLeft: "1px solid rgba(255,255,255,0.1)",
                padding: "12px 12px",
              }}>
                <div style={{ fontSize: 9, color: "var(--gold-bright)", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 8 }}>Specifications</div>
                {systemData.specs.map(spec => (
                  <div key={spec.label} className="data-row" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 5, marginBottom: 5 }}>
                    <span className="data-label" style={{ fontSize: 10 }}>{spec.label}</span>
                    <span className={`data-val ${spec.cls ?? ""}`} style={{ fontSize: 11 }}>{spec.val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Alerts */}
            {systemData.alerts.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                {systemData.alerts.map((a, i) => (
                  <div key={i} style={{
                    display: "flex", alignItems: "flex-start", gap: 10,
                    padding: "10px 14px", borderRadius: 8, marginBottom: 7,
                    background: "rgba(245,158,11,0.08)",
                    border: "1px solid rgba(245,158,11,0.2)",
                  }}>
                    <span style={{ fontSize: 14 }}>⚠</span>
                    <span style={{ fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 1.45 }}>{a.msg}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Inspection checklist */}
            <div className="panel" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, letterSpacing: "0.07em", textTransform: "uppercase" }}>Inspection Checklist</div>
                <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{checkedItems.size}/{systemData.checklist.length} Complete</span>
              </div>
              {systemData.checklist.map((item, i) => (
                <div key={i}
                  className={`checklist-item ${checkedItems.has(i) ? "done" : ""}`}
                  onClick={() => toggleCheck(i)}
                  data-testid={`checklist-${i}`}
                >
                  <div style={{
                    width: 20, height: 20, borderRadius: "50%",
                    background: checkedItems.has(i) ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.07)",
                    border: `1px solid ${checkedItems.has(i) ? "rgba(34,197,94,0.5)" : "rgba(255,255,255,0.15)"}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    flexShrink: 0,
                  }}>
                    {checkedItems.has(i) && <CheckCircle size={12} style={{ color: "var(--green)" }}/>}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 10, fontFamily: "var(--font-display)", fontWeight: 700, color: "var(--gold-bright)", minWidth: 18 }}>{i + 1}</span>
                    <span style={{ fontSize: 13, color: checkedItems.has(i) ? "var(--text-secondary)" : "rgba(255,255,255,0.85)", textDecoration: checkedItems.has(i) ? "line-through" : "none", lineHeight: 1.4 }}>{item}</span>
                  </div>
                </div>
              ))}

              {checkedItems.size === systemData.checklist.length && systemData.checklist.length > 0 && (
                <div style={{ marginTop: 10, padding: "10px 14px", borderRadius: 8, background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", display: "flex", alignItems: "center", gap: 8 }}>
                  <CheckCircle size={14} style={{ color: "var(--green)" }}/>
                  <span style={{ fontSize: 12, color: "var(--green)" }}>All checks complete. Log this in your maintenance logbook.</span>
                  <button className="btn-gold" style={{ marginLeft: "auto", fontSize: 10, padding: "6px 12px" }} onClick={() => navigate("/logbook")}>Log Entry →</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
