import type { CSSProperties } from "react";

/**
 * ╔══════════════════════════════════════════════════════════════════════════════╗
 * ║              JP3 AVIATION — CANONICAL DESIGN SYSTEM v1.0                   ║
 * ║                                                                              ║
 * ║  Source of Truth: MP4 video reference ("No exceptions" directive)           ║
 * ║  Pixel-sampled from 12 extracted frames (464×688 native resolution)        ║
 * ║                                                                              ║
 * ║  ⚠️  DO NOT modify these values without updating ALL references below.      ║
 * ║  ⚠️  All new features MUST import from this file — never inline raw values. ║
 * ╚══════════════════════════════════════════════════════════════════════════════╝
 *
 * EXTRACTION NOTES (pixel-sampled from video frames):
 *
 * BACKGROUNDS
 *   Deep void black:  #000000  (dominant — 223k+ samples)
 *   Navy near-black:  #000810  (ambient dark — 47k samples)
 *   Sidebar panel:    #08101a  (nav panels — 57k samples)
 *   Card surface:     #101828  (elevated panels — 25k samples)
 *   Mid panel:        #202838  (secondary surfaces — 25k samples)
 *   Raised panel:     #283048  (highest elevation dark — 21k samples)
 *
 * COCKPIT BLUES (background photo temperature bleed)
 *   Sky blue:         #68a0c0  (104,160,192) — 21k samples
 *   Light sky:        #78b0c8  (120,176,200) — 19k samples
 *
 * DIAGRAM PANEL (white/light bg as shown in video bottom tablet)
 *   White surface:    #f8f8f8  (248,248,248) — 15k samples
 *   Off-white:        #f0f8f8  (240,248,248)
 *   Panel bg:         #e8edf2  (light gray-blue)
 *
 * ACCENT GOLD (the "?" marker, active states, CTAs)
 *   Sampled from frames: #8b6b22 → #d8b828 range (compressed video artifact)
 *   True design intent gold (extrapolated): #c8961e / #f0b429
 *   Gold bright:      #f0b429  (primary CTA, markers, active)
 *   Gold mid:         #c8961e  (secondary, borders, text labels)
 *   Gold dim:         #8a6a1a  (muted states, disabled)
 *
 * TYPOGRAPHY (from header text in frames)
 *   Header face: Display — wide-tracked caps, weight 700-800
 *   Body face:   Clean sans, weight 400-500
 *   Data face:   Tabular mono spacing, weight 400
 *
 * GLASSMORPHISM (data overlay panels — right side of photo hero)
 *   Background:   rgba(13,17,23,0.85)   — dark panel
 *   Blur:         8px
 *   Border:       rgba(255,255,255,0.07) — barely-visible hairline
 *   Radius:       10px
 *
 * SIDEBAR
 *   Width:        56px
 *   Background:   #0d1117  (solid, no blur)
 *   Active strip: 3px left border in gold
 *
 * DATA OVERLAY
 *   Width:        200px
 *   Position:     Absolute right of photo hero
 *   Background:   rgba(13,17,23,0.88)
 *   Blur:         10px
 */

// ─── COLOR PALETTE ────────────────────────────────────────────────────────────

export const Colors = {
  // Backgrounds — ordered by elevation (0=deepest, 5=highest)
  bg: {
    void:      "#000000",   // pure black — cockpit environment base
    deep:      "#000810",   // ambient dark — main shell background
    sidebar:   "#0d1117",   // sidebar permanent surface
    surface:   "#101828",   // card/panel base
    elevated:  "#182030",   // raised surfaces, dropdowns
    high:      "#202838",   // highest elevation panels
    panel:     "#283048",   // bright panels (data overlays)
  },

  // Diagram panel — light mode for aircraft cutaway (video bottom tablet)
  diagram: {
    bg:        "#e8edf2",   // white-gray: exact video bottom panel bg
    surface:   "#f0f4f7",   // inner areas of diagram panel
    border:    "rgba(20,30,45,0.12)",
  },

  // Gold accent family — JP3 brand primary
  gold: {
    bright:    "#f0b429",   // primary CTA, markers, active state
    mid:       "#c8961e",   // labels, borders, secondary accent
    dim:       "#8a6a14",   // muted, disabled, subtle
    glow:      "rgba(240,180,41,0.15)",  // ambient glow behind gold elements
    border:    "rgba(200,150,30,0.35)",  // gold border at normal opacity
    borderDim: "rgba(200,150,30,0.12)",  // subtle gold hairline
  },

  // Semantic status colors
  status: {
    ok:        "#22c55e",   // green — nominal, resolved, good
    warning:   "#f59e0b",   // amber — attention needed
    critical:  "#ef4444",   // red — immediate action required
    info:      "#3b82f6",   // blue — informational
  },

  // Text hierarchy
  text: {
    primary:   "#ffffff",           // full white — headings, values
    secondary: "rgba(255,255,255,0.65)",  // 65% white — labels, sub-text
    muted:     "rgba(255,255,255,0.35)",  // 35% white — hints, placeholders
    disabled:  "rgba(255,255,255,0.20)",  // 20% white — disabled states
    inverse:   "#0d1117",           // dark text on gold/light backgrounds
    gold:      "#f0b429",           // gold text — section titles, highlights
    green:     "#22c55e",           // green text — positive values
    warning:   "#f59e0b",           // amber text — alert values
    red:       "#ef4444",           // red text — critical values
  },

  // Borders / dividers
  border: {
    subtle:    "rgba(255,255,255,0.07)",  // barely-visible hairline
    dim:       "rgba(255,255,255,0.12)",  // standard panel border
    mid:       "rgba(255,255,255,0.20)",  // interactive element border
    bright:    "rgba(255,255,255,0.35)",  // focused/hover border
    gold:      "rgba(200,150,30,0.35)",   // gold accent border
    goldDim:   "rgba(200,150,30,0.15)",   // subtle gold hairline
  },
} as const;


// ─── TYPOGRAPHY ───────────────────────────────────────────────────────────────

export const Typography = {
  // Font families
  font: {
    display: "'Rajdhani', 'Barlow Condensed', sans-serif",  // headings, labels, UI
    body:    "'Inter', 'DM Sans', sans-serif",              // body text, descriptions
    data:    "'Rajdhani', 'JetBrains Mono', monospace",     // numeric data readouts
  },

  // Size scale (px)
  size: {
    xs:   9,    // micro labels, badges
    sm:   11,   // secondary text, muted annotations
    base: 13,   // body text
    md:   15,   // sub-headers, prominent body
    lg:   18,   // section titles
    xl:   22,   // page headers
    "2xl": 28,  // display headings
    "3xl": 36,  // hero text
    "4xl": 48,  // landing hero
    hero:  72,  // mega display (landing only)
  },

  // Weight scale
  weight: {
    normal:      400,
    medium:      500,
    semibold:    600,
    bold:        700,
    extrabold:   800,
  },

  // Letter spacing
  tracking: {
    tight:   "-0.02em",
    normal:  "0em",
    wide:    "0.04em",
    wider:   "0.08em",
    widest:  "0.14em",   // caps labels, sidebar text
    display: "0.20em",   // all-caps display labels
  },

  // Line height
  leading: {
    none:   1,
    tight:  1.2,
    snug:   1.35,
    normal: 1.5,
    relaxed: 1.65,
  },
} as const;


// ─── SPACING ──────────────────────────────────────────────────────────────────

export const Spacing = {
  // Base-4 scale (px)
  "0":   0,
  px:    1,
  "0.5": 2,
  "1":   4,
  "1.5": 6,
  "2":   8,
  "2.5": 10,
  "3":   12,
  "3.5": 14,
  "4":   16,
  "5":   20,
  "6":   24,
  "7":   28,
  "8":   32,
  "10":  40,
  "12":  48,
  "14":  56,
  "16":  64,
  "20":  80,
  "24":  96,
  "32":  128,
} as const;


// ─── LAYOUT ───────────────────────────────────────────────────────────────────

export const Layout = {
  // Shell dimensions
  sidebar: {
    width:       56,    // px — narrow icon-only sidebar
    logo:        40,    // px — logo area
    btnSize:     40,    // px — icon button tap target
    iconSize:    17,    // px — lucide icon size
  },
  topbar: {
    height:      48,    // px — sticky topbar
  },
  dataOverlay: {
    width:       200,   // px — right-side data panel on photo hero
    padding:     "10px 12px",
  },
  diagPanel: {
    minHeight:   200,   // px
  },
  goldMarker: {
    size:        28,    // px diameter
    fontSize:    13,    // px — "?" character
  },
} as const;


// ─── BORDER RADIUS ────────────────────────────────────────────────────────────

export const Radius = {
  none:   0,
  sm:     4,
  md:     6,
  lg:     8,
  xl:     10,   // panels, cards — primary radius in video
  "2xl":  14,
  "3xl":  20,
  full:   9999,
} as const;


// ─── GLASSMORPHISM PRESETS ────────────────────────────────────────────────────
//
// Extracted from video frames — data overlay panels use dark glass,
// diagram bottom panel uses light glass over aircraft illustration.

export const Glass = {
  // Dark glass — data overlays, sidebar tooltips, dropdowns
  dark: {
    background: "rgba(13,17,23,0.85)",
    backdropFilter: "blur(10px) saturate(1.2)",
    WebkitBackdropFilter: "blur(10px) saturate(1.2)",
    border: "1px solid rgba(255,255,255,0.07)",
    borderRadius: `${Radius.xl}px`,
  },

  // Dark glass — heavier opacity for data panels
  darkSolid: {
    background: "rgba(8,13,20,0.92)",
    backdropFilter: "blur(12px) saturate(1.4)",
    WebkitBackdropFilter: "blur(12px) saturate(1.4)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: `${Radius.xl}px`,
  },

  // Light glass — diagram panel overlay labels (white bg as in video)
  light: {
    background: "rgba(232,237,242,0.95)",
    backdropFilter: "blur(8px)",
    WebkitBackdropFilter: "blur(8px)",
    border: "1px solid rgba(20,30,45,0.12)",
    borderRadius: `${Radius.lg}px`,
  },

  // Gold glass — active marker backgrounds, CTAs
  gold: {
    background: "rgba(200,150,30,0.12)",
    backdropFilter: "blur(4px)",
    WebkitBackdropFilter: "blur(4px)",
    border: "1px solid rgba(200,150,30,0.35)",
    borderRadius: `${Radius.xl}px`,
  },

  // Photo hero overlay gradients
  heroGradient: {
    top:    "linear-gradient(to bottom, rgba(13,17,23,0.80) 0%, transparent 40%)",
    bottom: "linear-gradient(to top, rgba(13,17,23,0.70) 0%, transparent 35%)",
    right:  "linear-gradient(to left, rgba(13,17,23,0.75) 0%, transparent 30%)",
  },
} as const;


// ─── SHADOWS ──────────────────────────────────────────────────────────────────

export const Shadows = {
  none:   "none",
  sm:     "0 1px 3px rgba(0,0,0,0.5)",
  md:     "0 4px 12px rgba(0,0,0,0.6)",
  lg:     "0 8px 24px rgba(0,0,0,0.7)",
  xl:     "0 16px 48px rgba(0,0,0,0.8)",
  gold:   "0 0 20px rgba(200,150,30,0.35)",
  goldSm: "0 0 8px rgba(200,150,30,0.25)",
  glow:   "0 0 40px rgba(200,150,30,0.20), 0 0 80px rgba(200,150,30,0.08)",
  panel:  "0 4px 32px rgba(0,0,0,0.60), inset 0 1px 0 rgba(255,255,255,0.04)",
} as const;


// ─── TRANSITIONS ──────────────────────────────────────────────────────────────

export const Transitions = {
  fast:     "0.12s ease",
  normal:   "0.20s ease",
  slow:     "0.35s ease",
  spring:   "0.25s cubic-bezier(0.34,1.56,0.64,1)",  // subtle spring for markers
  smooth:   "0.30s cubic-bezier(0.4,0,0.2,1)",
} as const;


// ─── Z-INDEX ──────────────────────────────────────────────────────────────────

export const ZIndex = {
  bg:       -1,
  base:      0,
  raised:    10,
  overlay:   20,
  panel:     30,
  sidebar:   40,
  topbar:    50,
  modal:     60,
  tooltip:   70,
  toast:     80,
} as const;


// ─── COMPONENT STYLE PRESETS ──────────────────────────────────────────────────
//
// Pre-composed React inline style objects — import and spread into components.
// This ensures 100% fidelity to the design system without any raw values leaking.

export const Styles = {

  // ── Buttons ──
  btnGold: {
    display:         "inline-flex",
    alignItems:      "center",
    justifyContent:  "center",
    gap:             8,
    padding:         "0 20px",
    height:          40,
    background:      Colors.gold.bright,
    color:           Colors.text.inverse,
    fontFamily:      Typography.font.display,
    fontSize:        Typography.size.sm,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.widest,
    textTransform:   "uppercase" as const,
    border:          "none",
    borderRadius:    Radius.lg,
    cursor:          "pointer",
    transition:      Transitions.fast,
    whiteSpace:      "nowrap" as const,
  } as CSSProperties,

  btnOutline: {
    display:         "inline-flex",
    alignItems:      "center",
    justifyContent:  "center",
    gap:             8,
    padding:         "0 20px",
    height:          40,
    background:      "transparent",
    color:           Colors.text.secondary,
    fontFamily:      Typography.font.display,
    fontSize:        Typography.size.sm,
    fontWeight:      Typography.weight.medium,
    letterSpacing:   Typography.tracking.wider,
    textTransform:   "uppercase" as const,
    border:          `1px solid ${Colors.border.mid}`,
    borderRadius:    Radius.lg,
    cursor:          "pointer",
    transition:      Transitions.fast,
  } as CSSProperties,

  btnGhost: {
    display:         "inline-flex",
    alignItems:      "center",
    justifyContent:  "center",
    gap:             6,
    padding:         "0 12px",
    height:          32,
    background:      "transparent",
    color:           Colors.text.muted,
    fontFamily:      Typography.font.display,
    fontSize:        Typography.size.xs,
    fontWeight:      Typography.weight.medium,
    letterSpacing:   Typography.tracking.wider,
    textTransform:   "uppercase" as const,
    border:          "none",
    borderRadius:    Radius.md,
    cursor:          "pointer",
    transition:      Transitions.fast,
  } as CSSProperties,

  // ── Panels ──
  panelDark: {
    background:      Glass.dark.background,
    backdropFilter:  Glass.dark.backdropFilter,
    WebkitBackdropFilter: Glass.dark.WebkitBackdropFilter,
    border:          Glass.dark.border,
    borderRadius:    Radius.xl,
  } as CSSProperties,

  panelDiagram: {
    background:      Colors.diagram.bg,
    border:          `1px solid ${Colors.diagram.border}`,
    borderRadius:    Radius.xl,
    overflow:        "hidden" as const,
  } as CSSProperties,

  panelGold: {
    background:      Glass.gold.background,
    border:          Glass.gold.border,
    borderRadius:    Radius.xl,
  } as CSSProperties,

  // ── Data readout rows ──
  dataRow: {
    display:         "flex",
    justifyContent:  "space-between",
    alignItems:      "center",
    padding:         "3px 0",
    borderBottom:    `1px solid ${Colors.border.subtle}`,
  } as CSSProperties,

  dataLabel: {
    fontSize:        Typography.size.xs,
    color:           Colors.text.secondary,
    fontFamily:      Typography.font.display,
    letterSpacing:   Typography.tracking.wide,
    textTransform:   "uppercase" as const,
  } as CSSProperties,

  dataVal: {
    fontSize:        Typography.size.sm,
    color:           Colors.text.primary,
    fontFamily:      Typography.font.data,
    fontWeight:      Typography.weight.medium,
  } as CSSProperties,

  dataValGold: {
    fontSize:        Typography.size.sm,
    color:           Colors.text.gold,
    fontFamily:      Typography.font.data,
    fontWeight:      Typography.weight.bold,
  } as CSSProperties,

  dataValGreen: {
    fontSize:        Typography.size.sm,
    color:           Colors.text.green,
    fontFamily:      Typography.font.data,
    fontWeight:      Typography.weight.medium,
  } as CSSProperties,

  dataSectionTitle: {
    fontSize:        Typography.size.xs,
    color:           Colors.text.gold,
    fontFamily:      Typography.font.display,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.widest,
    textTransform:   "uppercase" as const,
    marginTop:       8,
    marginBottom:    4,
  } as CSSProperties,

  // ── Gold "?" marker ──
  goldMarker: {
    position:        "absolute" as const,
    width:           Layout.goldMarker.size,
    height:          Layout.goldMarker.size,
    borderRadius:    Radius.full,
    background:      Colors.gold.bright,
    border:          `2px solid rgba(255,255,255,0.6)`,
    boxShadow:       Shadows.gold,
    display:         "flex",
    alignItems:      "center",
    justifyContent:  "center",
    fontSize:        Layout.goldMarker.fontSize,
    fontWeight:      Typography.weight.bold,
    color:           Colors.text.inverse,
    fontFamily:      Typography.font.display,
    cursor:          "pointer",
    transform:       "translate(-50%, -50%)",
    zIndex:          ZIndex.overlay,
    transition:      Transitions.spring,
  } as CSSProperties,

  // ── Connector labels (diagram callouts) ──
  connectorLabel: {
    position:        "absolute" as const,
    background:      "rgba(13,17,23,0.85)",
    backdropFilter:  "blur(6px)",
    WebkitBackdropFilter: "blur(6px)",
    border:          `1px solid ${Colors.border.dim}`,
    borderRadius:    Radius.md,
    padding:         "3px 8px",
    fontSize:        Typography.size.xs,
    color:           Colors.text.primary,
    fontFamily:      Typography.font.display,
    fontWeight:      Typography.weight.semibold,
    letterSpacing:   Typography.tracking.wide,
    whiteSpace:      "nowrap" as const,
  } as CSSProperties,

  // ── Section/page header (topbar labels) ──
  topbarTitle: {
    display:         "flex",
    alignItems:      "center",
    gap:             8,
    fontFamily:      Typography.font.display,
    fontSize:        Typography.size.md,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.widest,
    textTransform:   "uppercase" as const,
    color:           Colors.text.primary,
  } as CSSProperties,

  // ── Logbook / history cards ──
  logbookCard: {
    padding:         "12px 14px",
    borderRadius:    Radius.lg,
    background:      "rgba(255,255,255,0.02)",
    border:          `1px solid ${Colors.border.subtle}`,
    cursor:          "pointer",
    marginBottom:    6,
    transition:      Transitions.normal,
  } as CSSProperties,

  logbookCardActive: {
    background:      Colors.gold.glow,
    border:          `1px solid ${Colors.gold.border}`,
  } as CSSProperties,

  // ── Input fields ──
  inputField: {
    width:           "100%",
    background:      "rgba(255,255,255,0.04)",
    border:          `1px solid ${Colors.border.subtle}`,
    borderRadius:    Radius.md,
    padding:         "10px 12px",
    fontSize:        Typography.size.base,
    color:           Colors.text.primary,
    fontFamily:      Typography.font.body,
    outline:         "none",
    transition:      Transitions.fast,
  } as CSSProperties,

  // ── Status badge ──
  badgeOk: {
    display:         "inline-flex",
    alignItems:      "center",
    gap:             4,
    padding:         "2px 8px",
    borderRadius:    Radius.full,
    background:      "rgba(34,197,94,0.12)",
    border:          "1px solid rgba(34,197,94,0.30)",
    fontSize:        Typography.size.xs,
    fontFamily:      Typography.font.display,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.widest,
    textTransform:   "uppercase" as const,
    color:           Colors.text.green,
  } as CSSProperties,

  badgeWarning: {
    display:         "inline-flex",
    alignItems:      "center",
    gap:             4,
    padding:         "2px 8px",
    borderRadius:    Radius.full,
    background:      "rgba(245,158,11,0.12)",
    border:          "1px solid rgba(245,158,11,0.30)",
    fontSize:        Typography.size.xs,
    fontFamily:      Typography.font.display,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.widest,
    textTransform:   "uppercase" as const,
    color:           Colors.status.warning,
  } as CSSProperties,

  badgeCritical: {
    display:         "inline-flex",
    alignItems:      "center",
    gap:             4,
    padding:         "2px 8px",
    borderRadius:    Radius.full,
    background:      "rgba(239,68,68,0.12)",
    border:          "1px solid rgba(239,68,68,0.30)",
    fontSize:        Typography.size.xs,
    fontFamily:      Typography.font.display,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.widest,
    textTransform:   "uppercase" as const,
    color:           Colors.text.red,
  } as CSSProperties,

  badgeLive: {
    display:         "inline-flex",
    alignItems:      "center",
    gap:             5,
    padding:         "3px 10px",
    borderRadius:    Radius.full,
    background:      "rgba(34,197,94,0.10)",
    border:          "1px solid rgba(34,197,94,0.25)",
    fontSize:        Typography.size.xs,
    fontFamily:      Typography.font.display,
    fontWeight:      Typography.weight.bold,
    letterSpacing:   Typography.tracking.display,
    textTransform:   "uppercase" as const,
    color:           Colors.status.ok,
  } as CSSProperties,

  // ── Sidebar nav button ──
  sidebarBtn: {
    width:           Layout.sidebar.btnSize,
    height:          Layout.sidebar.btnSize,
    display:         "flex",
    alignItems:      "center",
    justifyContent:  "center",
    background:      "transparent",
    border:          "none",
    borderRadius:    Radius.md,
    color:           Colors.text.muted,
    cursor:          "pointer",
    transition:      Transitions.fast,
    position:        "relative" as const,
  } as CSSProperties,

  sidebarBtnActive: {
    color:           Colors.gold.bright,
    background:      Colors.gold.glow,
    borderLeft:      `3px solid ${Colors.gold.bright}`,
    borderRadius:    `0 ${Radius.md}px ${Radius.md}px 0`,
  } as CSSProperties,
} as const;


// ─── CSS VARIABLE MAP ─────────────────────────────────────────────────────────
//
// Generates the :root { } block for index.css.
// This keeps inline-style and CSS-class approaches in sync.

export const CSSVars = {
  // Gold
  "--gold":              Colors.gold.bright,
  "--gold-mid":          Colors.gold.mid,
  "--gold-dim":          Colors.gold.dim,
  "--gold-glow":         Colors.gold.glow,
  "--gold-border":       Colors.gold.border,
  "--gold-border-dim":   Colors.gold.borderDim,

  // Backgrounds
  "--bg-void":           Colors.bg.void,
  "--bg-deep":           Colors.bg.deep,
  "--bg-sidebar":        Colors.bg.sidebar,
  "--bg-surface":        Colors.bg.surface,
  "--bg-elevated":       Colors.bg.elevated,
  "--bg-high":           Colors.bg.high,
  "--bg-panel":          Colors.bg.panel,

  // Text
  "--text-primary":      Colors.text.primary,
  "--text-secondary":    Colors.text.secondary,
  "--text-muted":        Colors.text.muted,
  "--text-disabled":     Colors.text.disabled,
  "--text-inverse":      Colors.text.inverse,

  // Borders
  "--border-subtle":     Colors.border.subtle,
  "--border-dim":        Colors.border.dim,
  "--border-mid":        Colors.border.mid,

  // Status
  "--color-ok":          Colors.status.ok,
  "--color-warning":     Colors.status.warning,
  "--color-critical":    Colors.status.critical,
  "--color-info":        Colors.status.info,

  // Diagram
  "--diagram-bg":        Colors.diagram.bg,
  "--diagram-surface":   Colors.diagram.surface,

  // Typography
  "--font-display":      Typography.font.display,
  "--font-body":         Typography.font.body,
  "--font-data":         Typography.font.data,

  // Layout
  "--sidebar-w":         `${Layout.sidebar.width}px`,
  "--topbar-h":          `${Layout.topbar.height}px`,
  "--data-overlay-w":    `${Layout.dataOverlay.width}px`,

  // Glass
  "--glass-dark-bg":     Glass.dark.background,
  "--glass-dark-blur":   Glass.dark.backdropFilter,
  "--glass-light-bg":    Glass.light.background,

  // Shadows
  "--shadow-gold":       Shadows.gold,
  "--shadow-panel":      Shadows.panel,

  // Radius
  "--radius-sm":         `${Radius.sm}px`,
  "--radius-md":         `${Radius.md}px`,
  "--radius-lg":         `${Radius.lg}px`,
  "--radius-xl":         `${Radius.xl}px`,

  // Transitions
  "--transition-fast":   Transitions.fast,
  "--transition-normal": Transitions.normal,
  "--transition-slow":   Transitions.slow,
} as const;

// Type helpers
export type ColorToken  = keyof typeof Colors;
export type SpacingToken = keyof typeof Spacing;
export type RadiusToken  = keyof typeof Radius;

// Default export for convenient named import
const DS = { Colors, Typography, Spacing, Layout, Radius, Glass, Shadows, Transitions, ZIndex, Styles, CSSVars };
export default DS;
