import { useLocation } from "wouter";
import { Plane, Wrench, Zap, BookOpen, Shield, ChevronRight, Check, Star } from "lucide-react";
import aircraftHero from "@assets/aircraft_hero_real.jpg";
import aircraftIllustration from "@assets/aircraft_illustration.jpg";
import logoHD from "@assets/jp3_logo_hd.png";

const FEATURES = [
  { icon: Zap,      title: "Flash Diagnostics",       desc: "Enter any symptom — get instant FAA-referenced root cause analysis and step-by-step resolution guidance." },
  { icon: Wrench,   title: "Full System Diagnostics",  desc: "Interactive aircraft cutaway with clickable systems, live status, inspection checklists, and PDF export." },
  { icon: BookOpen, title: "FAA Maintenance Logbook",  desc: "Digital maintenance records in FAA-compliant format. Log work performed, parts used, and mechanic certification." },
  { icon: Shield,   title: "AD Compliance Tracking",   desc: "Stay current on Airworthiness Directives. Track compliance status and get automatic due-date alerts." },
];

const TESTIMONIALS = [
  { stars: 5, text: "\"This replaced three separate tools I was using. The flash diagnostics alone saved me hours on a tricky fuel system issue.\"", name: "Mark T.", role: "A&P Mechanic, Texas" },
  { stars: 5, text: "\"We run a fleet of 8 Cessnas. Squawk King IA keeps all our maintenance records in one place and alerts us before inspections are due.\"", name: "Sandra B.", role: "Flight School Owner, Florida" },
  { stars: 5, text: "\"I built this because I needed it myself. Every feature comes from real hangar experience — not a boardroom.\"", name: "Joe P.", role: "FAA-Certified A&P Mechanic, Creator" },
];

export default function LandingPage() {
  const [, navigate] = useLocation();

  return (
    <div style={{ minHeight: "100vh", background: "#0d1117", color: "white", overflowY: "auto" }}>

      {/* ── NAV ── */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 50,
        background: "rgba(13,17,23,0.85)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        padding: "0 32px", height: 56, display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <img src={logoHD} alt="JP3" style={{ height: 32, mixBlendMode: "screen" }}/>
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14, letterSpacing: "0.1em" }}>SQUAWK KING IA</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          {["Features", "Diagnostics", "Pricing"].map(item => (
            <button key={item} onClick={() => item === "Pricing" ? navigate("/pricing") : navigate("/dashboard")}
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.6)", cursor: "pointer", fontSize: 13, fontFamily: "var(--font-body)" }}>
              {item}
            </button>
          ))}
          <button className="btn-gold" onClick={() => navigate("/dashboard")}>
            Launch App <ChevronRight size={13}/>
          </button>
        </div>
      </nav>

      {/* ── HERO ── */}
      <div style={{ position: "relative", minHeight: "88vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        {/* Full bg aircraft photo */}
        <img src={aircraftHero} alt="Aircraft hero"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center right", opacity: 0.45 }}/>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to right, rgba(13,17,23,0.95) 40%, rgba(13,17,23,0.2) 100%)" }}/>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to bottom, transparent 60%, rgba(13,17,23,0.9))" }}/>

        <div style={{ position: "relative", padding: "0 64px", maxWidth: 680 }} className="fade-up">
          {/* Badge */}
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 7, marginBottom: 24,
            padding: "5px 14px", borderRadius: 20,
            background: "rgba(200,150,30,0.1)", border: "1px solid rgba(200,150,30,0.3)",
          }}>
            <div style={{ width: 5, height: 5, borderRadius: "50%", background: "var(--gold-bright)", animation: "pulse 2s infinite" }}/>
            <span style={{ fontSize: 11, color: "var(--gold-bright)", fontFamily: "var(--font-display)", letterSpacing: "0.12em", textTransform: "uppercase" }}>FAA-Certified Aircraft Diagnostics Platform</span>
          </div>

          <h1 style={{
            fontFamily: "var(--font-display)", fontWeight: 800,
            fontSize: "clamp(2.8rem, 6vw, 4.5rem)",
            lineHeight: 1.05, letterSpacing: "0.02em", marginBottom: 20,
          }}>
            FLY SMARTER.<br/>
            <span style={{ color: "var(--gold-bright)" }}>DIAGNOSE FASTER.</span>
          </h1>

          <p style={{ fontSize: 16, color: "rgba(255,255,255,0.65)", maxWidth: 480, lineHeight: 1.65, marginBottom: 36 }}>
            The professional aviation maintenance and diagnostics platform built by an FAA-certified aircraft mechanic. Real-time troubleshooting, FAA logbook creation, and compliance tools — in one cockpit-grade interface.
          </p>

          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            <button className="btn-gold" style={{ padding: "13px 30px", fontSize: 14, borderRadius: 8 }} onClick={() => navigate("/dashboard")}>
              Launch Dashboard <ChevronRight size={15}/>
            </button>
            <button className="btn-outline" style={{ padding: "13px 24px", fontSize: 14, borderRadius: 8 }} onClick={() => navigate("/pricing")}>
              View Plans
            </button>
          </div>

          {/* Stats */}
          <div style={{ display: "flex", gap: 36, marginTop: 44 }}>
            {[
              { val: "210+", label: "Flight Hours Logged" },
              { val: "140+", label: "Diagnostics Run" },
              { val: "FAA",  label: "A&P Certified Creator" },
              { val: "24/7", label: "Platform Uptime" },
            ].map(s => (
              <div key={s.val}>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22, color: "var(--gold-bright)" }}>{s.val}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── APP PREVIEW SECTION ── */}
      <div style={{ padding: "70px 64px", background: "rgba(10,14,20,0.8)" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <div style={{ fontSize: 11, color: "var(--gold-bright)", fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 10 }}>Built for Aviation Professionals</div>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.8rem, 4vw, 2.8rem)", letterSpacing: "0.02em" }}>
            Everything You Need<br/>In One Cockpit
          </h2>
        </div>

        {/* App screenshot mockup */}
        <div style={{
          maxWidth: 900, margin: "0 auto", borderRadius: 16, overflow: "hidden",
          border: "1px solid rgba(255,255,255,0.1)",
          boxShadow: "0 30px 80px rgba(0,0,0,0.5)",
        }}>
          <div style={{ background: "#1a2030", padding: "8px 14px", display: "flex", alignItems: "center", gap: 6 }}>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ef4444" }}/>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#f59e0b" }}/>
            <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#22c55e" }}/>
            <span style={{ marginLeft: 8, fontSize: 11, color: "rgba(255,255,255,0.3)", fontFamily: "var(--font-body)" }}>jp3aviation.com/dashboard</span>
          </div>
          <div style={{ position: "relative" }}>
            <img src={aircraftHero} alt="App preview"
              style={{ width: "100%", height: 380, objectFit: "cover", objectPosition: "center", display: "block", opacity: 0.7 }}/>
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to right, rgba(13,17,23,0.5), transparent 50%, rgba(13,17,23,0.5))" }}/>
            <div style={{ position: "absolute", top: 12, left: 14, fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14, letterSpacing: "0.06em" }}>SQUAWK KING IA <span style={{ fontSize: 9, padding: "2px 6px", background: "rgba(34,197,94,0.2)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e", borderRadius: 3, marginLeft: 6 }}>LIVE</span></div>
            <div style={{ position: "absolute", top: 50, left: 14, fontSize: 11, color: "rgba(255,255,255,0.4)" }}>N12345 · Cessna 172S Skyhawk</div>
          </div>
        </div>
      </div>

      {/* ── FEATURES ── */}
      <div style={{ padding: "70px 64px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20, maxWidth: 1200, margin: "0 auto" }}>
          {FEATURES.map(f => (
            <div key={f.title} style={{
              padding: "24px 22px", borderRadius: 12,
              background: "rgba(20,26,38,0.8)", border: "1px solid rgba(255,255,255,0.08)",
              backdropFilter: "blur(10px)",
            }}>
              <div style={{ width: 40, height: 40, borderRadius: 9, background: "rgba(200,150,30,0.12)", border: "1px solid rgba(200,150,30,0.2)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
                <f.icon size={18} style={{ color: "var(--gold-bright)" }}/>
              </div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 15, letterSpacing: "0.04em", marginBottom: 8 }}>{f.title}</div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,0.55)", lineHeight: 1.65 }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── AIRCRAFT DIAGRAM PREVIEW ── */}
      <div style={{ padding: "0 64px 70px", maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 11, color: "var(--gold-bright)", fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 12 }}>Interactive Diagnostics</div>
            <h3 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.5rem, 3vw, 2.2rem)", lineHeight: 1.2, marginBottom: 16 }}>Click any system to diagnose it instantly</h3>
            <p style={{ fontSize: 14, color: "rgba(255,255,255,0.55)", lineHeight: 1.7, marginBottom: 20 }}>
              Our interactive aircraft viewer lets you click any system — engine, fuel, avionics, airframe — and instantly see its status, specs, open alerts, and guided inspection checklist.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {["Real-time system status across all 8 aircraft systems", "Interactive inspection checklists with completion tracking", "One-click export to FAA-compliant PDF format", "Integrated Flash Diagnostics for guided troubleshooting"].map(item => (
                <div key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "rgba(255,255,255,0.7)" }}>
                  <Check size={13} style={{ color: "var(--gold-bright)", flexShrink: 0 }}/> {item}
                </div>
              ))}
            </div>
            <button className="btn-gold" style={{ marginTop: 24, padding: "11px 24px", borderRadius: 7, fontSize: 13 }} onClick={() => navigate("/diagnostics")}>
              Open Diagnostics <ChevronRight size={13}/>
            </button>
          </div>

          <div style={{ borderRadius: 12, overflow: "hidden", border: "1px solid rgba(255,255,255,0.1)", background: "#e8edf2", position: "relative", height: 280 }}>
            <img src={aircraftIllustration} alt="Aircraft diagram"
              style={{ width: "100%", height: "100%", objectFit: "contain", padding: "16px 120px 16px 16px" }}/>
            <div className="gold-marker" style={{ left: "44%", top: "48%", transform: "translate(-50%,-50%)" }}>?</div>
            {[
              { text: "Engine",    top: "30%", left: "15%" },
              { text: "Fuel",     top: "18%", left: "55%" },
              { text: "Avionics", top: "18%", left: "72%" },
            ].map(l => (
              <div key={l.text} style={{
                position: "absolute", top: l.top, left: l.left,
                background: "rgba(255,255,255,0.9)", border: "1px solid rgba(0,0,0,0.1)",
                padding: "2px 8px", borderRadius: 4, fontSize: 10, fontFamily: "var(--font-display)", fontWeight: 600, color: "#1a2030",
              }}>{l.text}</div>
            ))}
            <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 115, background: "rgba(13,17,23,0.82)", backdropFilter: "blur(8px)", borderLeft: "1px solid rgba(255,255,255,0.1)", padding: "12px" }}>
              <div style={{ fontSize: 9, color: "var(--gold-bright)", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.1em", marginBottom: 8 }}>SYSTEMS</div>
              {[["Engine","OK"],["Fuel","Warning"],["Avionics","OK"],["Airframe","OK"]].map(([s,v]) => (
                <div key={s} className="data-row" style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 5, marginBottom: 5 }}>
                  <span className="data-label" style={{ fontSize: 10 }}>{s}</span>
                  <span className={`data-val ${v === "Warning" ? "amber" : "green"}`} style={{ fontSize: 10 }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── TESTIMONIALS ── */}
      <div style={{ padding: "70px 64px", background: "rgba(10,14,20,0.7)" }}>
        <div style={{ textAlign: "center", marginBottom: 40 }}>
          <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.5rem, 3vw, 2.2rem)" }}>Trusted by Aviation Professionals</h2>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 18, maxWidth: 1100, margin: "0 auto" }}>
          {TESTIMONIALS.map(t => (
            <div key={t.name} style={{ padding: "22px 20px", borderRadius: 12, background: "rgba(20,26,38,0.9)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ display: "flex", gap: 2, marginBottom: 12 }}>
                {Array(t.stars).fill(0).map((_, i) => <Star key={i} size={13} style={{ color: "var(--gold-bright)", fill: "var(--gold-bright)" }}/>)}
              </div>
              <p style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", lineHeight: 1.65, marginBottom: 14, fontStyle: "italic" }}>{t.text}</p>
              <div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13 }}>{t.name}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>{t.role}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── CTA ── */}
      <div style={{ padding: "80px 64px", textAlign: "center" }}>
        <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(2rem, 4vw, 3rem)", marginBottom: 16 }}>
          Ready to Transform<br/><span style={{ color: "var(--gold-bright)" }}>Your Aviation Career?</span>
        </h2>
        <p style={{ fontSize: 15, color: "rgba(255,255,255,0.55)", marginBottom: 36, lineHeight: 1.6 }}>
          Join aviation professionals using Squawk King IA to streamline maintenance, ensure compliance, and build real passive income.
        </p>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
          <button className="btn-gold" style={{ padding: "14px 36px", fontSize: 14, borderRadius: 8 }} onClick={() => navigate("/dashboard")}>
            Start Free Today
          </button>
          <button className="btn-outline" style={{ padding: "14px 28px", fontSize: 14, borderRadius: 8 }} onClick={() => navigate("/pricing")}>
            View Pricing
          </button>
        </div>
      </div>

      {/* ── FOOTER ── */}
      <footer style={{ borderTop: "1px solid rgba(255,255,255,0.06)", padding: "24px 64px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <img src={logoHD} alt="JP3" style={{ height: 24, mixBlendMode: "screen" }}/>
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 12, letterSpacing: "0.08em" }}>SQUAWK KING IA</span>
        </div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.25)" }}>© 2026 Squawk King IA · Conroe, Texas</div>
        <div style={{ display: "flex", gap: 18, fontSize: 12, color: "rgba(255,255,255,0.4)" }}>
          {["Privacy", "Terms", "Support"].map(l => (
            <button key={l} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer" }}>{l}</button>
          ))}
        </div>
      </footer>
    </div>
  );
}
