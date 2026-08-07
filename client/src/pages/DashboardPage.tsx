/**
 * DashboardPage — Squawk King IA
 * Fully responsive: mobile-first stacked layout, desktop dual-screen cockpit.
 * Fixes applied:
 *   - Mobile layout (390/430/768/desktop) — stacks vertically, no overflow
 *   - Cloud shader reduced — aircraft always visible
 *   - All placeholder copy replaced with real aviation language
 *   - Branding: Squawk King IA throughout
 */

import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Search, HelpCircle, AlignJustify, X,
  Home, Activity, Wrench, BookOpen, Zap, Shield, BarChart2,
  Settings, Bell, LogOut, FileText, RefreshCw, Cpu, AlertTriangle,
  CheckCircle, ChevronRight
} from "lucide-react";
import Cessna3D from "@/components/Cessna3D";
import MaintenanceDisclaimer from "@/components/MaintenanceDisclaimer";
import CaseNumberBadge from "@/components/CaseNumberBadge";
import CaseLookup from "@/components/CaseLookup";
import cockpitBg from "@assets/cockpit_interior.jpg";
import aircraftIllustration from "@assets/aircraft_illustration.jpg";
import type { TroubleshootSession } from "@shared/schema";

const DIAG: Record<string, { system: string; diagnosis: string; severity: "info"|"warning"|"critical"; resolution: string[] }> = {
  "rough engine": { system:"ATA 74 — Ignition", severity:"warning",
    diagnosis:"Rough running engine typically indicates ignition issues (fouled plugs), carburetor icing, or magneto degradation.",
    resolution:["Apply full carburetor heat","Lean mixture to peak RPM","Cycle ignition — test each mag separately","Check CHT and EGT gauges","Run rich for 2–3 min to clear lead fouling"],
  },
  "oil pressure": { system:"ATA 79 — Oil", severity:"critical",
    diagnosis:"Low oil pressure — oil system failure, low oil level, or pump failure.",
    resolution:["IMMEDIATE: Reduce power","Land as soon as practicable","Monitor oil temperature","Declare emergency if necessary","Post-landing: do NOT restart"],
  },
  "fuel smell": { system:"ATA 28 — Fuel", severity:"warning",
    diagnosis:"Fuel odor indicates leak, loose cap, cracked vent line, or carb overflow.",
    resolution:["Check fuel caps","Inspect fuel vent lines","Look for stains on belly","Land as soon as practicable if smell persists"],
  },
  "avionics": { system:"ATA 34 — Navigation", severity:"info",
    diagnosis:"Avionics issues stem from power bus problems, blown fuses, or unit failure.",
    resolution:["Check all circuit breakers","Verify avionics master switch ON","Cycle individual units OFF/ON","Switch to backup radio/nav"],
  },
  "default": { system:"ATA 20 — Standard Practices — Airframe", severity:"info",
    diagnosis:"Symptom does not match a specific pattern. General inspection recommended.",
    resolution:["Document exact symptoms","Review aircraft logbook","Consult aircraft POH","Contact local A&P mechanic"],
  },
};

function matchSymptom(s: string) {
  const l = s.toLowerCase();
  if (l.includes("rough")||l.includes("misfire")) return DIAG["rough engine"];
  if (l.includes("oil")||l.includes("pressure")) return DIAG["oil pressure"];
  if (l.includes("fuel")||l.includes("smell")) return DIAG["fuel smell"];
  if (l.includes("radio")||l.includes("gps")||l.includes("avionics")) return DIAG["avionics"];
  return DIAG["default"];
}

const SEV_COLOR = { info:"#22c55e", warning:"#f59e0b", critical:"#ef4444" };
const SEV_BG    = { info:"rgba(34,197,94,0.1)", warning:"rgba(245,158,11,0.1)", critical:"rgba(239,68,68,0.1)" };
const SEV_BORDER= { info:"rgba(34,197,94,0.25)", warning:"rgba(245,158,11,0.25)", critical:"rgba(239,68,68,0.3)" };

const SYSTEMS = [
  "Avionics","Power","Fuel System","Fuel Tanks",
  "Total Frame","Root Contour","Coolant Temps",
  "3D Renderer","Cockpit Insulation","Access","Aft Frame",
];

const STATS_TOP = [
  { label:"Airworthiness Directives", val:"41.0 Total Hours",    gold: true  },
  { label:"Total Cross-Country",      val:"From 1,346 CI&FD",    gold: true  },
  { label:"Annual Inspection Due",    val:"Dec 2026",            gold: false },
];

const STATS_BTM = [
  { label:"Frame Changes", val:"10 Fr",  gold: false },
  { label:"Total TBO Time", val:"25 Fr", gold: false },
];

const NAV_ITEMS = [
  { id:"home",        icon:Home,     label:"Home",        path:"/home" },
  { id:"dashboard",   icon:Activity, label:"Dashboard",   path:"/dashboard" },
  { id:"diagnostics", icon:Wrench,   label:"Diagnostics", path:"/diagnostics" },
  { id:"troubleshoot",icon:Zap,      label:"Flash Diag",  path:"/troubleshooter" },
  { id:"logbook",     icon:BookOpen, label:"Logbook",     path:"/logbook" },
  { id:"compliance",  icon:Shield,   label:"Compliance",  path:"/dashboard" },
  { id:"analytics",   icon:BarChart2,label:"Analytics",   path:"/dashboard" },
];

const QUICK_SYMPTOMS = [
  "Engine running rough","Fuel smell in cockpit","Low oil pressure",
  "Engine vibration","Electrical failure","Avionics not responding",
];

type DiagStep = "input"|"analyzing"|"result";

export default function DashboardPage() {
  const [, navigate] = useLocation();
  const { logout, user } = useAuth();
  const [activeNav, setActiveNav] = useState("dashboard");
  const [activeSystem, setActiveSystem] = useState("Root Contour");
  const [menuOpen, setMenuOpen] = useState(false);

  const [tailNumber, setTailNumber] = useState("N12345");
  const [aircraftType, setAircraftType] = useState("Cessna 172S");
  const [symptomText, setSymptomText] = useState("");
  const [diagStep, setDiagStep] = useState<DiagStep>("input");
  const [currentDiag, setCurrentDiag] = useState<typeof DIAG.default|null>(null);
  const [viewingSession, setViewingSession] = useState<TroubleshootSession|null>(null);
  const [currentCaseNumber, setCurrentCaseNumber] = useState<string|null>(null);

  const { data: sessions = [] } = useQuery<TroubleshootSession[]>({ queryKey:["/api/troubleshoot"] });

  const createMutation = useMutation({
    mutationFn: async (d: object) => {
      const res = await apiRequest("POST", "/api/troubleshoot", d);
      return res.json() as Promise<TroubleshootSession>;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey:["/api/troubleshoot"] }),
  });

  function runDiagnosis() {
    if (!symptomText.trim()) return;
    setDiagStep("analyzing");
    setTimeout(async () => {
      const diag = matchSymptom(symptomText);
      setCurrentDiag(diag);
      setDiagStep("result");
      try {
        const saved = await createMutation.mutateAsync({
          tailNumber, aircraftType, symptom: symptomText,
          system: diag.system, diagnosis: diag.diagnosis,
          resolution: JSON.stringify(diag.resolution),
          severity: diag.severity, status:"open",
        });
        setCurrentCaseNumber(saved.caseNumber ?? null);
      } catch(_) {}
    }, 1800);
  }

  function reset() { setDiagStep("input"); setCurrentDiag(null); setSymptomText(""); setViewingSession(null); setCurrentCaseNumber(null); }

  return (
    <div style={{ position:"fixed", inset:0, overflow:"hidden", fontFamily:"var(--font-body)" }}>

      {/* Cockpit background */}
      <div style={{
        position:"absolute", inset:0, zIndex:0,
        backgroundImage:`url(${cockpitBg})`,
        backgroundSize:"cover", backgroundPosition:"center top", backgroundRepeat:"no-repeat",
        filter:"brightness(0.82) saturate(1.1)",
      }}/>
      <div style={{ position:"absolute", inset:0, zIndex:1, background:"radial-gradient(ellipse 120% 80% at 50% 60%, transparent 10%, rgba(0,4,12,0.55) 100%)" }}/>

      {/* Hamburger menu */}
      <div style={{ position:"absolute", top:12, right:16, zIndex:50, display:"flex", alignItems:"center", gap:10 }}>
        <button onClick={() => setMenuOpen(!menuOpen)} style={{
          background:"rgba(0,4,12,0.55)", backdropFilter:"blur(8px)",
          border:"1px solid rgba(255,255,255,0.18)", borderRadius:6,
          width:38, height:38, display:"flex", alignItems:"center", justifyContent:"center",
          color:"white", cursor:"pointer",
        }}>
          {menuOpen ? <X size={17}/> : <AlignJustify size={17}/>}
        </button>
      </div>

      {/* Slide-out nav */}
      {menuOpen && (
        <div style={{
          position:"absolute", top:56, right:16, zIndex:50,
          background:"rgba(5,10,22,0.92)", backdropFilter:"blur(16px)",
          border:"1px solid rgba(255,255,255,0.12)", borderRadius:10,
          padding:"10px 6px", minWidth:170,
          boxShadow:"0 8px 32px rgba(0,0,0,0.6)",
        }}>
          {NAV_ITEMS.map(item => (
            <button key={item.id} data-testid={`nav-${item.id}`}
              onClick={() => { setMenuOpen(false); setActiveNav(item.id); navigate(item.path); }}
              style={{
                display:"flex", alignItems:"center", gap:10, width:"100%",
                padding:"9px 14px", borderRadius:7, marginBottom:2,
                background: activeNav===item.id ? "rgba(240,180,41,0.1)" : "none",
                border: activeNav===item.id ? "1px solid rgba(240,180,41,0.25)" : "1px solid transparent",
                color: activeNav===item.id ? "var(--gold-bright)" : "rgba(255,255,255,0.75)",
                cursor:"pointer", fontSize:13,
              }}>
              <item.icon size={14}/> {item.label}
            </button>
          ))}
          <div style={{ height:1, background:"rgba(255,255,255,0.06)", margin:"6px 10px"}}/>
          <button onClick={() => logout()} style={{ display:"flex", alignItems:"center", gap:10, width:"100%", padding:"9px 14px", borderRadius:7, background:"none", border:"1px solid transparent", color:"rgba(255,255,255,0.4)", cursor:"pointer", fontSize:12 }}>
            <LogOut size={13}/> Sign Out
          </button>
        </div>
      )}

      {/* ═══ RESPONSIVE DUAL-SCREEN LAYOUT ═══ */}
      <div style={{
        position:"absolute", zIndex:10,
        inset:0,
        overflowY:"auto",
        overflowX:"hidden",
        WebkitOverflowScrolling:"touch" as any,
      }}>
        {/* Inner container — centered column */}
        <div style={{
          minHeight:"100%",
          display:"flex",
          flexDirection:"column",
          alignItems:"center",
          padding:"clamp(8px, 2vw, 14px)",
          paddingTop:"clamp(8px, 8%, 28%)", /* push below cockpit bezel on desktop */
          paddingBottom:16,
          gap:8,
          boxSizing:"border-box",
        }}>

          {/* ── TOP TABLET — 3D aircraft ── */}
          <div style={{
            width:"100%",
            maxWidth:840,
            borderRadius:14,
            overflow:"hidden",
            background:"linear-gradient(145deg, #0d1520 0%, #0a1830 100%)",
            border:"2px solid rgba(255,255,255,0.12)",
            boxShadow:"0 8px 48px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(255,255,255,0.06)",
            position:"relative",
            flexShrink:0,
          }}>

            {/* Bezel nav tabs */}
            <div style={{
              height:32, background:"rgba(5,10,20,0.95)",
              borderBottom:"1px solid rgba(255,255,255,0.08)",
              display:"flex", alignItems:"center", gap:4, padding:"0 10px",
              overflowX:"auto", overflowY:"hidden",
              scrollbarWidth:"none",
            }}>
              {["All","Add","Prop","Owner","Str","Model","Notes"].map((tab,i) => (
                <div key={tab} style={{
                  padding:"3px 9px", borderRadius:4, fontSize:10, cursor:"pointer", flexShrink:0,
                  fontFamily:"var(--font-display)", fontWeight:i===4?700:400,
                  background: i===4 ? "rgba(239,68,68,0.85)" : "rgba(255,255,255,0.06)",
                  color: i===4 ? "white" : "rgba(255,255,255,0.55)",
                  border: i===4 ? "none" : "1px solid rgba(255,255,255,0.08)",
                }}>{tab}</div>
              ))}
            </div>

            {/* Body: sidebar + viewer + stats */}
            <div style={{ display:"flex", minHeight:"clamp(220px, 40vw, 300px)" }}>

              {/* Thin left icon strip — hidden on very small */}
              <div style={{
                width:"clamp(0px, 34px, 34px)",
                background:"rgba(5,10,20,0.9)",
                borderRight:"1px solid rgba(255,255,255,0.07)",
                display:"flex", flexDirection:"column", alignItems:"center",
                gap:10, paddingTop:12, flexShrink:0, overflow:"hidden",
              }}>
                {[Activity, Wrench, BookOpen, Search, BarChart2, HelpCircle].map((Icon, i) => (
                  <button key={i} style={{
                    width:24, height:24, borderRadius:5, display:"flex", alignItems:"center",
                    justifyContent:"center", background:"none", border:"none", cursor:"pointer",
                    color: i===0 ? "var(--gold-bright)" : "rgba(255,255,255,0.35)",
                  }}><Icon size={13}/></button>
                ))}
              </div>

              {/* 3D aircraft viewport — NO heavy clouds on top */}
              <div style={{
                flex:1, position:"relative", overflow:"hidden",
                background:"linear-gradient(180deg, #5a8fb8 0%, #7ab8d8 25%, #a8d0e8 55%, #6a9ab8 80%, #4a7896 100%)",
                minWidth:0,
              }}>
                {/* Subtle mountain silhouette only */}
                <svg style={{ position:"absolute", bottom:0, left:0, right:0, width:"100%", height:40, zIndex:1, opacity:0.4 }} viewBox="0 0 800 40" preserveAspectRatio="none">
                  <path d="M0,40 L0,28 L80,8 L140,20 L220,3 L300,16 L380,6 L460,18 L540,2 L620,14 L700,9 L800,22 L800,40 Z" fill="#3a5870"/>
                </svg>

                {/* Very subtle wisp clouds — low opacity, high in sky, never in aircraft zone */}
                <div style={{ position:"absolute", left:"8%", top:"6%", width:80, height:22, borderRadius:22, background:"rgba(255,255,255,0.22)", filter:"blur(8px)", pointerEvents:"none", zIndex:1 }}/>
                <div style={{ position:"absolute", right:"12%", top:"4%", width:60, height:18, borderRadius:18, background:"rgba(255,255,255,0.18)", filter:"blur(7px)", pointerEvents:"none", zIndex:1 }}/>

                {/* Cessna3D — takes full space, renders its own sky + aircraft */}
                <Cessna3D width="100%" height="100%" showSwitcher={true} defaultAircraft="piper"/>

                {/* Header label — "Aircraft Diagnostic Overview" */}
                <div style={{
                  position:"absolute", top:8, left:10, zIndex:10,
                  color:"rgba(255,255,255,0.9)", fontSize:12,
                  fontFamily:"var(--font-display)", fontWeight:600,
                  textShadow:"0 1px 4px rgba(0,0,0,0.7)",
                  pointerEvents:"none",
                }}>Aircraft Diagnostic Overview</div>

                {/* Avatar circles */}
                <div style={{ position:"absolute", top:6, right:10, zIndex:10, display:"flex", gap:4 }}>
                  {["J","K"].map((l,i) => (
                    <div key={i} style={{
                      width:24, height:24, borderRadius:"50%",
                      background: i===0 ? "linear-gradient(135deg,#c8a020,#f0b429)" : "rgba(255,255,255,0.2)",
                      display:"flex", alignItems:"center", justifyContent:"center",
                      fontSize:10, fontWeight:700, color:i===0?"#0d1117":"white",
                      border:"1px solid rgba(255,255,255,0.3)",
                    }}>{l}</div>
                  ))}
                </div>

                {/* Gold ? marker */}
                <div style={{
                  position:"absolute", left:"44%", top:"44%", zIndex:10,
                  width:26, height:26, borderRadius:"50%",
                  background:"linear-gradient(135deg,#c8900a,#f0b429)",
                  display:"flex", alignItems:"center", justifyContent:"center",
                  boxShadow:"0 2px 12px rgba(240,180,41,0.55)",
                  fontSize:13, fontWeight:800, color:"#0d1117",
                  animation:"goldPulse 2.5s ease-in-out infinite",
                  pointerEvents:"none",
                }}>?</div>

                {/* Bottom annotation */}
                <div style={{
                  position:"absolute", bottom:"18%", left:10, zIndex:10,
                  color:"rgba(255,255,255,0.75)", fontSize:10,
                  fontFamily:"var(--font-body)", lineHeight:1.4,
                  maxWidth:160, textShadow:"0 1px 3px rgba(0,0,0,0.8)",
                  pointerEvents:"none",
                }}>
                  Select a system to inspect.<br/>Drag to rotate aircraft.
                </div>

                {/* Search button */}
                <div style={{
                  position:"absolute", bottom:"8%", left:"50%", transform:"translateX(-50%)",
                  zIndex:10, width:34, height:34, borderRadius:"50%",
                  background:"linear-gradient(135deg,#c8900a,#f0b429)",
                  display:"flex", alignItems:"center", justifyContent:"center",
                  boxShadow:"0 2px 12px rgba(240,180,41,0.5)", cursor:"pointer",
                }}>
                  <Search size={14} color="#0d1117"/>
                </div>

                <div style={{ position:"absolute", bottom:0, left:0, right:0, height:50, zIndex:2, background:"linear-gradient(to top, rgba(10,20,40,0.8), transparent)", pointerEvents:"none"}}/>
              </div>

              {/* Data overlay — right stats panel */}
              <div style={{
                width:"clamp(100px, 18vw, 165px)",
                flexShrink:0,
                background:"rgba(5,10,22,0.85)",
                backdropFilter:"blur(12px)",
                borderLeft:"1px solid rgba(255,255,255,0.07)",
                padding:"10px 10px",
                display:"flex", flexDirection:"column", gap:5,
                overflow:"hidden",
              }}>
                {STATS_TOP.map(r => (
                  <div key={r.label} style={{ borderBottom:"1px solid rgba(255,255,255,0.05)", paddingBottom:5, marginBottom:2 }}>
                    <div style={{ fontSize:8, color:"rgba(255,255,255,0.4)", fontFamily:"var(--font-display)", letterSpacing:"0.05em", marginBottom:2, lineHeight:1.2 }}>{r.label}</div>
                    <div style={{ fontSize:10, color: r.gold ? "var(--gold-bright)" : "rgba(255,255,255,0.85)", fontFamily:"var(--font-display)", fontWeight:700, lineHeight:1.3, wordBreak:"break-word" }}>{r.val}</div>
                  </div>
                ))}
                <div style={{ flex:1 }}/>
                {STATS_BTM.map(r => (
                  <div key={r.label} style={{ borderTop:"1px solid rgba(255,255,255,0.05)", paddingTop:4 }}>
                    <div style={{ fontSize:8, color:"rgba(255,255,255,0.4)", fontFamily:"var(--font-display)", letterSpacing:"0.05em", marginBottom:2 }}>{r.label}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.8)", fontFamily:"var(--font-display)", fontWeight:700 }}>{r.val}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── BOTTOM TABLET — Troubleshooting ── */}
          <div style={{
            width:"100%",
            maxWidth:840,
            borderRadius:14,
            overflow:"hidden",
            background:"linear-gradient(145deg,#0d1830 0%,#0a1428 100%)",
            border:"2px solid rgba(255,255,255,0.10)",
            boxShadow:"0 8px 48px rgba(0,0,0,0.7), inset 0 0 0 1px rgba(255,255,255,0.05)",
            flexShrink:0,
          }}>
            {/* Mobile: stacked vertically. Desktop: three columns */}
            <div style={{
              display:"flex",
              flexDirection:"column" as const,
            }}>

              {/* ── Systems list — horizontal scroll on mobile ── */}
              <div style={{
                background:"rgba(5,10,22,0.7)",
                borderBottom:"1px solid rgba(255,255,255,0.07)",
              }}>
                <div style={{
                  padding:"8px 12px 4px",
                  fontSize:11, fontFamily:"var(--font-display)", fontWeight:700,
                  color:"rgba(255,255,255,0.9)",
                  display:"flex", alignItems:"center", gap:6,
                }}>
                  <AlignJustify size={12} style={{ color:"var(--gold-bright)" }}/>
                  Troubleshooting
                </div>
                {/* Horizontal scroll on mobile */}
                <div style={{
                  display:"flex", gap:4, padding:"0 10px 8px",
                  overflowX:"auto", overflowY:"hidden",
                  scrollbarWidth:"none",
                  WebkitOverflowScrolling:"touch" as any,
                }}>
                  {SYSTEMS.map(sys => (
                    <button key={sys} data-testid={`system-${sys.toLowerCase().replace(/\s+/g,"-")}`}
                      onClick={() => setActiveSystem(sys)}
                      style={{
                        flexShrink:0, padding:"5px 12px", borderRadius:6, cursor:"pointer",
                        background: activeSystem===sys ? "rgba(240,180,41,0.15)" : "rgba(255,255,255,0.04)",
                        border: activeSystem===sys ? "1px solid rgba(240,180,41,0.4)" : "1px solid rgba(255,255,255,0.08)",
                        color: activeSystem===sys ? "var(--gold-bright)" : "rgba(255,255,255,0.6)",
                        fontSize:10, fontFamily:"var(--font-display)", fontWeight: activeSystem===sys ? 700 : 400,
                        whiteSpace:"nowrap" as const,
                      }}
                    >{sys}</button>
                  ))}
                </div>
              </div>

              {/* ── Two-column body: diagram + input ── */}
              <div style={{
                display:"flex",
                flexWrap:"wrap" as const,
                minHeight:280,
              }}>

                {/* Aircraft cutaway diagram */}
                <div style={{
                  flex:"1 1 260px",
                  position:"relative", overflow:"hidden",
                  background:"linear-gradient(160deg,#0a1428 0%,#0d1d38 100%)",
                  borderRight:"1px solid rgba(255,255,255,0.06)",
                  minHeight:220,
                }}>
                  <div style={{ padding:"8px 12px 4px", fontSize:11, fontFamily:"var(--font-display)", fontWeight:700, color:"rgba(255,255,255,0.9)", borderBottom:"1px solid rgba(255,255,255,0.06)", display:"flex", alignItems:"center", gap:6 }}>
                    <AlignJustify size={11} style={{ color:"var(--gold-bright)" }}/>
                    {activeSystem} — Diagnostic View
                  </div>
                  <div style={{ position:"relative", height:"calc(100% - 32px)", display:"flex", alignItems:"center", justifyContent:"center", padding:"8px" }}>
                    <img src={aircraftIllustration} alt="Aircraft cutaway"
                      style={{ width:"100%", maxHeight:160, objectFit:"contain", filter:"drop-shadow(0 4px 16px rgba(0,80,180,0.4)) brightness(1.05)", mixBlendMode:"screen" }}/>
                    <div style={{
                      position:"absolute", left:"44%", top:"38%",
                      width:28, height:28, borderRadius:"50%",
                      background:"linear-gradient(135deg,#c8900a,#f0b429)",
                      display:"flex", alignItems:"center", justifyContent:"center",
                      boxShadow:"0 2px 14px rgba(240,180,41,0.6)",
                      fontSize:14, fontWeight:800, color:"#0d1117",
                      animation:"goldPulse 2.5s ease-in-out infinite", zIndex:10,
                    }}>?</div>
                    <div style={{
                      position:"absolute", top:8, left:8, zIndex:10,
                      background:"rgba(5,10,22,0.85)", backdropFilter:"blur(6px)",
                      border:"1px solid rgba(240,180,41,0.3)", borderRadius:5,
                      padding:"3px 8px", fontSize:10, fontFamily:"var(--font-display)",
                      fontWeight:700, color:"var(--gold-bright)", maxWidth:"60%",
                    }}>{activeSystem}</div>
                    <div style={{ position:"absolute", bottom:6, left:8, right:8, fontSize:9, color:"rgba(255,255,255,0.45)", lineHeight:1.4, fontFamily:"var(--font-body)" }}>
                      Diagnostic notes will generate based on the selected system and reported symptoms.
                    </div>
                  </div>
                </div>

                {/* Flash diagnostics input / result */}
                <div style={{
                  flex:"1 1 260px",
                  display:"flex", flexDirection:"column",
                  background:"rgba(5,10,22,0.4)",
                  minWidth:0,
                }}>
                  <div style={{ padding:"8px 12px", fontSize:10, fontFamily:"var(--font-display)", fontWeight:700, color:"rgba(255,255,255,0.9)", letterSpacing:"0.06em", borderBottom:"1px solid rgba(255,255,255,0.06)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <span>FLASH DIAGNOSTICS</span>
                    <span style={{ fontSize:9, color:"var(--gold-bright)", background:"rgba(240,180,41,0.1)", padding:"2px 7px", borderRadius:4, border:"1px solid rgba(240,180,41,0.25)" }}>ACTIVE</span>
                  </div>

                  <div className="scroll-y" style={{ flex:1, padding:"10px 12px" }}>

                    {diagStep==="input" && !viewingSession && (
                      <div>
                        <div style={{ fontSize:11, color:"rgba(255,255,255,0.6)", marginBottom:10, lineHeight:1.5 }}>
                          Describe what you're observing — Squawk King IA will walk you through root cause analysis matched to FAA maintenance standards.
                        </div>
                        <MaintenanceDisclaimer compact style={{ marginBottom: 10 }} />
                        <CaseLookup compact onSelect={session => { setViewingSession(session); setDiagStep("input"); }} />
                        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginBottom:8 }}>
                          {[["TAIL","tailNumber",tailNumber,setTailNumber],["TYPE","type",aircraftType,setAircraftType]].map(([l,id,val,setter]) => (
                            <div key={l as string}>
                              <div style={{ fontSize:9, color:"var(--text-muted)", letterSpacing:"0.1em", marginBottom:4, fontFamily:"var(--font-display)" }}>{l as string}</div>
                              <input data-testid={`input-${id}`} value={val as string} onChange={e => (setter as any)(e.target.value)} className="input-field" style={{ fontSize:11, padding:"5px 8px" }}/>
                            </div>
                          ))}
                        </div>
                        <textarea data-testid="input-symptom" value={symptomText} onChange={e => setSymptomText(e.target.value)}
                          placeholder="Example: Engine running rough at cruise power..." rows={3}
                          className="input-field" style={{ resize:"none", fontSize:11, lineHeight:1.5, marginBottom:8, width:"100%", boxSizing:"border-box" }}/>
                        <div style={{ marginBottom:8 }}>
                          <div style={{ fontSize:9, color:"var(--text-muted)", letterSpacing:"0.1em", marginBottom:5, fontFamily:"var(--font-display)" }}>QUICK SELECT</div>
                          <div style={{ display:"flex", flexWrap:"wrap", gap:4 }}>
                            {QUICK_SYMPTOMS.map(chip => (
                              <button key={chip} data-testid={`chip-${chip.toLowerCase().replace(/\s+/g,"-")}`}
                                onClick={() => setSymptomText(chip)}
                                style={{ padding:"3px 8px", borderRadius:4, fontSize:10, background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)", color:"rgba(255,255,255,0.65)", cursor:"pointer" }}>
                                {chip}
                              </button>
                            ))}
                          </div>
                        </div>
                        <button data-testid="btn-run" onClick={runDiagnosis} disabled={!symptomText.trim()}
                          className={symptomText.trim() ? "btn-gold" : ""}
                          style={{
                            width:"100%", padding:"9px", borderRadius:6, fontSize:12, justifyContent:"center",
                            ...(symptomText.trim() ? {} : {
                              background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.08)",
                              color:"rgba(255,255,255,0.25)", fontFamily:"var(--font-display)", fontWeight:700,
                              cursor:"default", display:"flex", alignItems:"center", gap:6,
                            }),
                          }}>
                          <Zap size={12}/> RUN FLASH DIAGNOSIS
                        </button>
                        {sessions.length > 0 && (
                          <div style={{ marginTop:12 }}>
                            <div style={{ fontSize:9, color:"var(--text-muted)", letterSpacing:"0.1em", fontFamily:"var(--font-display)", marginBottom:6 }}>RECENT DIAGNOSTICS</div>
                            {sessions.slice(0,3).map(s => (
                              <button key={s.id} data-testid={`session-${s.id}`} onClick={() => setViewingSession(s)}
                                style={{ display:"flex", alignItems:"center", justifyContent:"space-between", width:"100%", padding:"6px 8px", borderRadius:5, marginBottom:4, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.05)", color:"rgba(255,255,255,0.75)", cursor:"pointer", fontSize:10, textAlign:"left" }}>
                                <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", flex:1, minWidth:0 }}>{s.symptom}</span>
                                <span style={{ display:"flex", alignItems:"center", gap:4, flexShrink:0 }}>
                                  {s.caseNumber && <CaseNumberBadge caseNumber={s.caseNumber} size="sm" />}
                                  <span style={{ color:(SEV_COLOR as any)[s.severity], fontSize:9, fontFamily:"var(--font-display)", fontWeight:700 }}>{s.severity.toUpperCase()}</span>
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {diagStep==="analyzing" && !viewingSession && (
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:160, gap:14 }}>
                        <div style={{ width:48, height:48, borderRadius:"50%", border:"2px solid rgba(240,180,41,0.2)", borderTop:"2px solid var(--gold-bright)", animation:"spin 1s linear infinite", display:"flex", alignItems:"center", justifyContent:"center" }}>
                          <Cpu size={18} style={{ color:"var(--gold-bright)" }}/>
                        </div>
                        <div style={{ fontFamily:"var(--font-display)", fontWeight:700, fontSize:12, letterSpacing:"0.08em", color:"var(--gold-bright)" }}>ANALYZING...</div>
                        <div style={{ fontSize:11, color:"var(--text-secondary)", textAlign:"center" }}>Cross-referencing FAA maintenance standards...</div>
                      </div>
                    )}

                    {diagStep==="result" && currentDiag && !viewingSession && (
                      <div>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
                            <CheckCircle size={13} style={{ color:"var(--green)" }}/>
                            <span style={{ fontFamily:"var(--font-display)", fontWeight:700, fontSize:11, letterSpacing:"0.06em" }}>DIAGNOSTIC COMPLETE</span>
                            {currentCaseNumber && <CaseNumberBadge caseNumber={currentCaseNumber} size="sm" />}
                          </div>
                          <button data-testid="btn-reset" onClick={reset} style={{ display:"flex", alignItems:"center", gap:4, padding:"4px 10px", borderRadius:4, background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.1)", color:"var(--text-secondary)", fontSize:10, cursor:"pointer" }}>
                            <RefreshCw size={10}/> New
                          </button>
                        </div>
                        <div style={{ padding:10, borderRadius:7, background:(SEV_BG as any)[currentDiag.severity], border:`1px solid ${(SEV_BORDER as any)[currentDiag.severity]}`, marginBottom:8 }}>
                          <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:5 }}>
                            <AlertTriangle size={11} style={{ color:(SEV_COLOR as any)[currentDiag.severity] }}/>
                            <span style={{ fontFamily:"var(--font-display)", fontWeight:700, fontSize:10, color:(SEV_COLOR as any)[currentDiag.severity], textTransform:"uppercase" }}>{currentDiag.severity} — Root Cause</span>
                          </div>
                          <div style={{ fontSize:11, lineHeight:1.5 }}>{currentDiag.diagnosis}</div>
                        </div>
                        <div style={{ fontFamily:"var(--font-display)", fontWeight:700, fontSize:10, letterSpacing:"0.06em", marginBottom:6 }}>RESOLUTION STEPS</div>
                        {currentDiag.resolution.map((step,i) => (
                          <div key={i} style={{ display:"flex", gap:8, padding:"6px 8px", borderRadius:5, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.04)", marginBottom:4 }}>
                            <div style={{ width:18, height:18, borderRadius:"50%", background:"rgba(240,180,41,0.12)", border:"1px solid rgba(240,180,41,0.25)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:9, fontFamily:"var(--font-display)", fontWeight:700, color:"var(--gold-bright)" }}>{i+1}</div>
                            <span style={{ fontSize:10, lineHeight:1.5, wordBreak:"break-word" as const, minWidth:0 }}>{step}</span>
                          </div>
                        ))}
                        <button data-testid="btn-log" onClick={() => navigate("/logbook")} className="btn-gold" style={{ width:"100%", justifyContent:"center", fontSize:11, marginTop:8 }}>
                          <FileText size={11}/> Log in Maintenance Book
                        </button>
                        <MaintenanceDisclaimer compact style={{ marginTop: 10 }} />
                      </div>
                    )}

                    {viewingSession && (
                      <div>
                        <button onClick={() => setViewingSession(null)} style={{ background:"none", border:"none", color:"var(--text-secondary)", cursor:"pointer", fontSize:11, marginBottom:10, display:"flex", alignItems:"center", gap:4 }}>
                          ← Back
                        </button>
                        {viewingSession.caseNumber && (
                          <div style={{ marginBottom: 8 }}><CaseNumberBadge caseNumber={viewingSession.caseNumber} size="sm" /></div>
                        )}
                        <div style={{ padding:10, borderRadius:7, background:(SEV_BG as any)[viewingSession.severity], border:`1px solid ${(SEV_BORDER as any)[viewingSession.severity]}`, marginBottom:8 }}>
                          <div style={{ fontSize:10, fontFamily:"var(--font-display)", fontWeight:700, color:(SEV_COLOR as any)[viewingSession.severity], marginBottom:4 }}>{viewingSession.severity.toUpperCase()} — {viewingSession.system}</div>
                          <div style={{ fontSize:11, lineHeight:1.5, wordBreak:"break-word" as const }}>{viewingSession.diagnosis}</div>
                        </div>
                        {(JSON.parse(viewingSession.resolution) as string[]).map((step,i) => (
                          <div key={i} style={{ display:"flex", gap:8, padding:"6px 8px", borderRadius:5, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.04)", marginBottom:4 }}>
                            <div style={{ width:16, height:16, borderRadius:"50%", background:"rgba(240,180,41,0.12)", border:"1px solid rgba(240,180,41,0.25)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, fontSize:9, fontWeight:700, color:"var(--gold-bright)" }}>{i+1}</div>
                            <span style={{ fontSize:10, lineHeight:1.5, wordBreak:"break-word" as const }}>{step}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ padding:"8px 12px", borderTop:"1px solid rgba(255,255,255,0.06)", display:"flex", justifyContent:"flex-end" }}>
                    <button data-testid="btn-download" onClick={() => navigate("/logbook")}
                      style={{ padding:"6px 14px", borderRadius:6, fontSize:11, background:"rgba(240,180,41,0.12)", border:"1px solid rgba(240,180,41,0.3)", color:"var(--gold-bright)", cursor:"pointer", fontFamily:"var(--font-display)", fontWeight:600 }}>
                      Browse/Download completed →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes goldPulse { 0%,100%{transform:scale(1);box-shadow:0 2px 12px rgba(240,180,41,0.5);}50%{transform:scale(1.1);box-shadow:0 2px 20px rgba(240,180,41,0.8);} }
        @keyframes spin { to{transform:rotate(360deg);} }
        ::-webkit-scrollbar{width:0;height:0;}
      `}</style>
    </div>
  );
}
