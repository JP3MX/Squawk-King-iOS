/**
 * Squawk King IA — Design System Reference Page
 *
 * Route: /#/design-system
 *
 * A living style guide that renders every design token, component variant,
 * and glassmorphism preset from design-system.ts.
 *
 * Usage:
 *   - Open during development to verify visual fidelity to the MP4 source.
 *   - Add to any new component here first before wiring into a real page.
 *   - Every token shown here is sourced from design-system.ts — no raw values.
 */

import type { ReactNode, CSSProperties } from "react";
import { useLocation } from "wouter";
import { Colors, Typography, Glass, Shadows, Radius, Spacing } from "@/design-system";
import {
  Zap, Shield, BookOpen, Settings, Bell, LogOut,
  CheckCircle, AlertTriangle, XCircle, Info,
  ChevronRight, Plus, Search, Download,
} from "lucide-react";

// ── Swatch component ────────────────────────────────────────────────────────
function Swatch({ color, label, hex }: { color: string; label: string; hex?: string }) {
  const isLight = color.includes("f8f8") || color.includes("e8e") || color.includes("f0f4");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 90 }}>
      <div style={{
        width: "100%",
        height: 52,
        background: color,
        borderRadius: Radius.lg,
        border: "1px solid rgba(255,255,255,0.12)",
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.20)",
      }}/>
      <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.08em", color: "var(--text-secondary)", textTransform: "uppercase" }}>{label}</div>
      {hex && <div style={{ fontSize: 8, fontFamily: "monospace", color: "var(--text-muted)" }}>{hex}</div>}
    </div>
  );
}

// ── Section header ───────────────────────────────────────────────────────────
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ marginBottom: 40 }}>
      <div style={{
        fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700,
        letterSpacing: "0.25em", textTransform: "uppercase",
        color: "var(--gold)", marginBottom: 16,
        borderBottom: "1px solid var(--border-subtle)",
        paddingBottom: 8,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

// ── Row helper ───────────────────────────────────────────────────────────────
function Row({ children, gap = 12, wrap = true }: { children: ReactNode; gap?: number; wrap?: boolean }) {
  return (
    <div style={{ display: "flex", flexWrap: wrap ? "wrap" : "nowrap", gap, alignItems: "flex-start" }}>
      {children}
    </div>
  );
}

export default function DesignSystemPage() {
  const [, navigate] = useLocation();

  return (
    <div className="app-shell">
      <div className="cockpit-bg" />

      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo" onClick={() => navigate("/dashboard")}>
          <svg viewBox="0 0 36 36" fill="none">
            <rect width="36" height="36" rx="8" fill="rgba(200,150,30,0.18)" stroke="rgba(200,150,30,0.5)" strokeWidth="1.2"/>
            <path d="M8 18 L18 8 L28 18" stroke="#f0b429" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            <path d="M11 23 L25 23" stroke="#f0b429" strokeWidth="1.2" strokeLinecap="round" opacity="0.6"/>
          </svg>
        </div>
        <div className="sidebar-sep"/>
        {[
          { icon: Zap, label: "Design" },
          { icon: Shield, label: "Diagnostics" },
          { icon: BookOpen, label: "Logbook" },
        ].map(({ icon: Icon, label }) => (
          <button key={label} className="sidebar-btn" title={label}>
            <Icon size={17}/>
            <span className="sidebar-tooltip">{label}</span>
          </button>
        ))}
        <div style={{ flex: 1 }}/>
        <div className="sidebar-sep"/>
        <button className="sidebar-btn"><Settings size={16}/></button>
        <button className="sidebar-btn" onClick={() => navigate("/")}><LogOut size={15}/></button>
      </aside>

      {/* Main */}
      <main className="main-content">
        {/* Topbar */}
        <div className="topbar">
          <div className="topbar-title">
            <Zap size={15} style={{ color: "var(--gold)" }}/>
            Design System
            <span className="topbar-badge">v1.0</span>
          </div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", fontFamily: "var(--font-display)", letterSpacing: "0.10em" }}>
            Source: design-system.ts · MP4-extracted tokens
          </div>
        </div>

        {/* Content */}
        <div className="scroll-y" style={{ flex: 1, padding: "24px 28px" }}>

          {/* ── COLOR PALETTE ── */}
          <Section title="Color Palette — Backgrounds">
            <Row>
              <Swatch color={Colors.bg.void}      label="void"     hex="#000000"/>
              <Swatch color={Colors.bg.deep}      label="deep"     hex="#000810"/>
              <Swatch color={Colors.bg.sidebar}   label="sidebar"  hex="#0d1117"/>
              <Swatch color={Colors.bg.surface}   label="surface"  hex="#101828"/>
              <Swatch color={Colors.bg.elevated}  label="elevated" hex="#182030"/>
              <Swatch color={Colors.bg.high}      label="high"     hex="#202838"/>
              <Swatch color={Colors.bg.panel}     label="panel"    hex="#283048"/>
            </Row>
          </Section>

          <Section title="Color Palette — Gold Accent">
            <Row>
              <Swatch color={Colors.gold.bright}  label="bright"     hex="#f0b429"/>
              <Swatch color={Colors.gold.mid}     label="mid"        hex="#c8961e"/>
              <Swatch color={Colors.gold.dim}     label="dim"        hex="#8a6a14"/>
              <Swatch color={Colors.gold.glow}    label="glow"       hex="rgba(240,180,41,.15)"/>
              <Swatch color={Colors.gold.border}  label="border"     hex="rgba(200,150,30,.35)"/>
            </Row>
          </Section>

          <Section title="Color Palette — Diagram & Status">
            <Row>
              <Swatch color={Colors.diagram.bg}       label="diagram bg"  hex="#e8edf2"/>
              <Swatch color={Colors.diagram.surface}  label="diagram surf" hex="#f0f4f7"/>
              <Swatch color={Colors.status.ok}        label="ok"          hex="#22c55e"/>
              <Swatch color={Colors.status.warning}   label="warning"     hex="#f59e0b"/>
              <Swatch color={Colors.status.critical}  label="critical"    hex="#ef4444"/>
              <Swatch color={Colors.status.info}      label="info"        hex="#3b82f6"/>
            </Row>
          </Section>

          {/* ── TYPOGRAPHY ── */}
          <Section title="Typography — Display (Rajdhani)">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                { size: 48, weight: 800, label: "Hero — 48/800" },
                { size: 36, weight: 800, label: "Display — 36/800" },
                { size: 28, weight: 700, label: "H1 — 28/700" },
                { size: 22, weight: 700, label: "H2 — 22/700" },
                { size: 18, weight: 600, label: "H3 — 18/600" },
                { size: 15, weight: 700, label: "Section — 15/700 tracked" },
              ].map(({ size, weight, label }) => (
                <div key={label} style={{ display: "flex", alignItems: "baseline", gap: 16 }}>
                  <div style={{
                    fontFamily: "var(--font-display)",
                    fontSize: size,
                    fontWeight: weight,
                    color: "var(--text-primary)",
                    letterSpacing: size < 18 ? "0.14em" : "-0.01em",
                    textTransform: size < 18 ? "uppercase" : undefined,
                    lineHeight: 1,
                  }}>
                    Squawk King IA
                  </div>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-display)", letterSpacing: "0.10em", textTransform: "uppercase", flexShrink: 0 }}>{label}</div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Typography — Body & Data">
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 13, fontFamily: "var(--font-body)", color: "var(--text-primary)", lineHeight: 1.5 }}>
                Body regular — The professional aviation maintenance platform built by an FAA-certified A&P mechanic.
              </div>
              <div style={{ fontSize: 11, fontFamily: "var(--font-body)", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                Body small secondary — Real-time troubleshooting, FAA logbook creation, and compliance tools.
              </div>
              <div style={{ fontSize: 11, fontFamily: "var(--font-data)", color: "var(--gold)", letterSpacing: "0.04em" }}>
                Data display — 1,336 hr  ·  41.0 AD  ·  NOMINAL  ·  N12345
              </div>
              <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.20em", textTransform: "uppercase", color: "var(--text-muted)" }}>
                MICRO LABEL — SECTION TITLE — STATUS BADGE
              </div>
            </div>
          </Section>

          {/* ── GLASSMORPHISM ── */}
          <Section title="Glassmorphism Presets">
            <Row>
              {/* Dark glass */}
              <div style={{ ...Glass.dark, padding: 16, width: 200, flexShrink: 0 }}>
                <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 8 }}>Dark Glass</div>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  bg: rgba(13,17,23,0.85)<br/>
                  blur: 10px saturate(1.2)<br/>
                  border: rgba(255,255,255,0.07)
                </div>
              </div>

              {/* Dark solid glass */}
              <div style={{ ...Glass.darkSolid, padding: 16, width: 200, flexShrink: 0 }}>
                <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 8 }}>Dark Solid</div>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  bg: rgba(8,13,20,0.92)<br/>
                  blur: 12px saturate(1.4)<br/>
                  border: rgba(255,255,255,0.06)
                </div>
              </div>

              {/* Gold glass */}
              <div style={{ ...Glass.gold, padding: 16, width: 200, flexShrink: 0 }}>
                <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 8 }}>Gold Glass</div>
                <div style={{ fontSize: 10, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  bg: rgba(200,150,30,0.12)<br/>
                  blur: 4px<br/>
                  border: rgba(200,150,30,0.35)
                </div>
              </div>

              {/* Light glass (on light bg) */}
              <div style={{ ...Glass.light, padding: 16, width: 200, flexShrink: 0 }}>
                <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", color: "#1a2030", marginBottom: 8 }}>Light Glass</div>
                <div style={{ fontSize: 10, color: "#3a4558", lineHeight: 1.5 }}>
                  bg: rgba(232,237,242,0.95)<br/>
                  blur: 8px<br/>
                  border: rgba(20,30,45,0.12)
                </div>
              </div>
            </Row>
          </Section>

          {/* ── SHADOWS ── */}
          <Section title="Shadows">
            <Row>
              {[
                { name: "gold",   shadow: Shadows.gold,   label: "Gold glow" },
                { name: "goldSm", shadow: Shadows.goldSm, label: "Gold sm" },
                { name: "glow",   shadow: Shadows.glow,   label: "Ambient glow" },
                { name: "panel",  shadow: Shadows.panel,  label: "Panel" },
                { name: "xl",     shadow: Shadows.xl,     label: "XL" },
              ].map(({ name, shadow, label }) => (
                <div key={name} style={{
                  width: 100, height: 60,
                  background: Colors.bg.surface,
                  borderRadius: Radius.xl,
                  boxShadow: shadow,
                  display: "flex", alignItems: "flex-end", justifyContent: "center",
                  paddingBottom: 8,
                }}>
                  <div style={{ fontSize: 8, color: "var(--text-muted)", fontFamily: "var(--font-display)", letterSpacing: "0.10em", textTransform: "uppercase" }}>{label}</div>
                </div>
              ))}
            </Row>
          </Section>

          {/* ── BUTTONS ── */}
          <Section title="Buttons">
            <Row gap={10} wrap={false}>
              <button className="btn-gold">
                <Zap size={13}/> Run Diagnosis
              </button>
              <button className="btn-gold" disabled>
                <Zap size={13}/> Disabled
              </button>
              <button className="btn-outline">
                <Download size={13}/> Export PDF
              </button>
              <button className="btn-ghost">
                <Search size={12}/> Search
              </button>
              <button className="btn-ghost">
                <Plus size={12}/> New Entry
              </button>
            </Row>
          </Section>

          {/* ── STATUS BADGES ── */}
          <Section title="Badges & Status">
            <Row gap={10} wrap={false}>
              <span className="badge-live">Live</span>
              <span className="badge-ok">
                <CheckCircle size={9}/> Nominal
              </span>
              <span className="badge-warning">
                <AlertTriangle size={9}/> Warning
              </span>
              <span className="badge-critical">
                <XCircle size={9}/> Critical
              </span>
            </Row>
            <div style={{ height: 12 }}/>
            <Row gap={10} wrap={false}>
              <span className="status-dot ok"/>
              <span className="status-dot warning"/>
              <span className="status-dot critical"/>
              <span className="status-dot info"/>
            </Row>
          </Section>

          {/* ── GOLD MARKER ── */}
          <Section title="Gold Marker & Connectors">
            <div style={{ position: "relative", width: 300, height: 140, background: Colors.diagram.bg, borderRadius: Radius.xl, overflow: "visible" }}>
              {/* Simulated aircraft shape */}
              <div style={{
                position: "absolute", inset: 16,
                background: Colors.diagram.surface,
                borderRadius: Radius.lg,
                border: `1px solid ${Colors.diagram.border}`,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <svg viewBox="0 0 180 60" width="180" height="60" fill="none">
                  <ellipse cx="90" cy="30" rx="75" ry="12" fill="#c8d0d8" stroke="#a0aab4" strokeWidth="0.5"/>
                  <rect x="20" y="26" width="140" height="8" rx="4" fill="#d8e0e8" stroke="#b0bac4" strokeWidth="0.5"/>
                  <polygon points="80,30 100,22 100,38" fill="#b0bcc8"/>
                  <rect x="58" y="20" width="20" height="20" rx="2" fill="#c0ccda"/>
                  <rect x="100" y="22" width="40" height="16" rx="2" fill="#c0ccda"/>
                </svg>
              </div>
              {/* Gold marker */}
              <div className="gold-marker" style={{ left: "42%", top: "55%" }}>?</div>
              {/* Callout label */}
              <div className="callout-label" style={{ left: "58%", top: "20%" }}>Fuel System</div>
              <div className="callout-label" style={{ left: "15%", top: "70%" }}>Engine</div>
            </div>
          </Section>

          {/* ── DATA ROWS ── */}
          <Section title="Data Readout Rows">
            <div style={{ width: 200, ...Glass.darkSolid as CSSProperties, padding: 12 }}>
              <div className="data-section-title">Engine</div>
              <div className="data-row">
                <span className="data-label">AD</span>
                <span className="data-val gold">41.0h</span>
              </div>
              <div className="data-row">
                <span className="data-label">Total Frame</span>
                <span className="data-val">1,336</span>
              </div>
              <div className="data-row">
                <span className="data-label">Prop</span>
                <span className="data-val green">33 hr</span>
              </div>
              <div className="data-row">
                <span className="data-label">Status</span>
                <span className="data-val green">NOMINAL</span>
              </div>
              <div className="data-section-title">Airframe</div>
              <div className="data-row">
                <span className="data-label">Total hrs</span>
                <span className="data-val gold">14 hr</span>
              </div>
              <div className="data-row">
                <span className="data-label">Turbulence</span>
                <span className="data-val warning">3.5 h</span>
              </div>
            </div>
          </Section>

          {/* ── LOGBOOK CARDS ── */}
          <Section title="Logbook & Checklist Cards">
            <div style={{ maxWidth: 400 }}>
              <div className="logbook-card">
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span className="badge-warning"><AlertTriangle size={8}/> Repair</span>
                  <span style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-display)" }}>2026-06-18</span>
                </div>
                <div style={{ fontSize: 13, color: "var(--text-primary)", marginBottom: 3 }}>Replaced fuel cap o-ring seals on both tanks</div>
                <div style={{ fontSize: 10, color: "var(--text-muted)" }}>fuel · N12345 · 1h</div>
              </div>
              <div className="logbook-card active">
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span className="badge-ok"><CheckCircle size={8}/> Inspection</span>
                  <span style={{ fontSize: 9, color: "var(--text-muted)", fontFamily: "var(--font-display)" }}>2026-06-10</span>
                </div>
                <div style={{ fontSize: 13, color: "var(--text-primary)", marginBottom: 3 }}>100-hour inspection per Lycoming O-360 manual</div>
                <div style={{ fontSize: 10, color: "var(--text-muted)" }}>engine · N12345 · 4.5h</div>
              </div>
              <div className="checklist-item">
                <div className="step-number">1</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4 }}>Check fuel quantity in all tanks — verify caps are secure</div>
                <ChevronRight size={12} style={{ color: "var(--text-muted)", marginLeft: "auto", flexShrink: 0 }}/>
              </div>
              <div className="checklist-item done">
                <div className="step-number done">✓</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4, textDecoration: "line-through", opacity: 0.5 }}>Drain gascolator and check for water/contamination</div>
              </div>
            </div>
          </Section>

          {/* ── INPUTS ── */}
          <Section title="Form Elements">
            <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 380 }}>
              <input className="input-field" placeholder="Tail number — N12345" defaultValue=""/>
              <input className="input-field" placeholder="Aircraft type — Cessna 172S" defaultValue=""/>
              <textarea className="input-field" placeholder="Describe the symptom in detail..." style={{ height: 80 }}/>
              <select className="input-field">
                <option>Maintenance</option>
                <option>Inspection</option>
                <option>Repair</option>
              </select>
            </div>
          </Section>

          {/* ── TAB PILLS ── */}
          <Section title="Navigation — Tab Pills">
            <Row gap={6} wrap={false}>
              <button className="tab-pill active">All</button>
              <button className="tab-pill">Maintenance</button>
              <button className="tab-pill">Inspection</button>
              <button className="tab-pill">Repair</button>
              <button className="tab-pill">Overhaul</button>
            </Row>
          </Section>

          {/* ── NAV LIST ── */}
          <Section title="Navigation — System List">
            <div style={{ width: 200, background: "rgba(13,17,23,0.85)", borderRadius: Radius.xl, overflow: "hidden", border: "1px solid var(--border-subtle)" }}>
              {["Airframe", "Engine", "Fuel System", "Avionics", "Propeller", "Landing Gear"].map((name, i) => (
                <button key={name} className={`nav-list-item ${i === 2 ? "active" : ""}`} style={{ display: "flex" }}>
                  <span className={`status-dot ${i === 2 ? "warning" : "ok"}`}/>
                  {name}
                  <ChevronRight size={12} style={{ marginLeft: "auto", opacity: 0.5 }}/>
                </button>
              ))}
            </div>
          </Section>

          {/* ── SPACING SCALE ── */}
          <Section title="Spacing Scale (base-4)">
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8 }}>
              {([2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64] as number[]).map(px => (
                <div key={px} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ width: 6, height: px, background: Colors.gold.mid, borderRadius: 2 }}/>
                  <div style={{ fontSize: 8, color: "var(--text-muted)", fontFamily: "monospace" }}>{px}</div>
                </div>
              ))}
            </div>
          </Section>

          {/* ── BORDER RADIUS ── */}
          <Section title="Border Radius Scale">
            <Row gap={12}>
              {[
                { r: Radius.sm,   label: "sm / 4px" },
                { r: Radius.md,   label: "md / 6px" },
                { r: Radius.lg,   label: "lg / 8px" },
                { r: Radius.xl,   label: "xl / 10px" },
                { r: Radius["2xl"], label: "2xl / 14px" },
                { r: Radius["3xl"], label: "3xl / 20px" },
              ].map(({ r, label }) => (
                <div key={label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                  <div style={{
                    width: 56, height: 56,
                    background: Colors.bg.surface,
                    border: `1px solid ${Colors.border.dim}`,
                    borderRadius: r,
                  }}/>
                  <div style={{ fontSize: 8, color: "var(--text-muted)", fontFamily: "var(--font-display)", letterSpacing: "0.06em", textTransform: "uppercase" }}>{label}</div>
                </div>
              ))}
            </Row>
          </Section>

          {/* ── PRICING CARDS SAMPLE ── */}
          <Section title="Pricing Cards">
            <Row gap={12}>
              <div className="pricing-card" style={{ width: 220 }}>
                <div>
                  <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--text-muted)", marginBottom: 4 }}>Starter</div>
                  <div style={{ fontSize: 20, fontFamily: "var(--font-display)", fontWeight: 800, color: "var(--text-primary)" }}>Free Pilot</div>
                </div>
                <div className="pricing-price"><sup>$</sup>0<span>/mo</span></div>
                <button className="btn-outline" style={{ width: "100%" }}>Start Free</button>
              </div>
              <div className="pricing-card featured" style={{ width: 220 }}>
                <div>
                  <div style={{ fontSize: 9, fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--gold)", marginBottom: 4 }}>★ Popular</div>
                  <div style={{ fontSize: 20, fontFamily: "var(--font-display)", fontWeight: 800, color: "var(--text-primary)" }}>Pro Mechanic</div>
                </div>
                <div className="pricing-price"><sup>$</sup>29<span>/mo</span></div>
                <button className="btn-gold" style={{ width: "100%" }}>Start Pro</button>
              </div>
            </Row>
          </Section>

          {/* ── HOW TO USE ── */}
          <Section title="How to Use This System">
            <div style={{ ...Glass.dark as CSSProperties, padding: 20, maxWidth: 680 }}>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.7, fontFamily: "var(--font-body)" }}>
                <div style={{ color: "var(--gold)", fontFamily: "var(--font-display)", fontSize: 11, fontWeight: 700, letterSpacing: "0.10em", textTransform: "uppercase", marginBottom: 10 }}>
                  Import from design-system.ts
                </div>
                <code style={{ display: "block", background: "rgba(0,0,0,0.4)", borderRadius: 6, padding: "10px 12px", fontSize: 11, fontFamily: "monospace", color: "var(--text-primary)", marginBottom: 12 }}>
                  {`import { Colors, Glass, Shadows, Styles } from "@/design-system";\n\n// Inline style:\n<div style={{ background: Colors.gold.bright, ...Glass.dark }}>\n\n// CSS class (uses CSS vars from :root):\n<div className="panel data-overlay">`}
                </code>
                <div style={{ color: "var(--text-muted)", fontSize: 11 }}>
                  • Never use raw hex values in components — always import from design-system.ts<br/>
                  • CSS classes in index.css consume the same tokens via CSS variables<br/>
                  • Add new components to this page first to verify visual fidelity<br/>
                  • Run /#/design-system to preview live in any build
                </div>
              </div>
            </div>
          </Section>

          <div style={{ height: 40 }}/>
        </div>
      </main>
    </div>
  );
}
