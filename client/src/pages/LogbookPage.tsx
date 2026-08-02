import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  BookOpen, Plane, Wrench, Zap, Shield, BarChart2, Settings,
  Bell, LogOut, Home, Activity, Plus, Search, Download,
  Trash2, ChevronLeft, ChevronRight, CheckCircle, X
} from "lucide-react";
import type { LogbookEntry } from "@shared/schema";

const NAV = [
  { id: "home",         icon: Home,     label: "Home",      path: "/home" },
  { id: "dashboard",    icon: Activity, label: "Dashboard", path: "/dashboard" },
  { id: "diagnostics",  icon: Wrench,   label: "Diagnostics",path: "/diagnostics" },
  { id: "troubleshoot", icon: Zap,      label: "Flash Diag",path: "/troubleshooter" },
  { id: "logbook",      icon: BookOpen, label: "Logbook",   path: "/logbook" },
  { id: "compliance",   icon: Shield,   label: "Compliance",path: "/dashboard" },
  { id: "analytics",    icon: BarChart2,label: "Analytics", path: "/dashboard" },
];

const ENTRY_TYPES = ["All", "Maintenance", "Inspection", "Repair", "Overhaul"];
const TYPE_COLORS: Record<string, string> = {
  Maintenance: "#3b82f6", Inspection: "#22c55e", Repair: "#f59e0b", Overhaul: "#a855f7",
};

type View = "list" | "detail" | "new";

const BLANK_FORM = {
  tailNumber: "N12345", aircraftType: "Cessna 172S",
  date: new Date().toISOString().split("T")[0],
  entryType: "Maintenance", system: "Engine",
  workPerformed: "", partsUsed: "",
  laborHours: "", mechanicName: "", mechanicCert: "",
  airframeTime: "", adCompliance: "no", notes: "",
};

export default function LogbookPage() {
  const [, navigate] = useLocation();
  const { logout } = useAuth();
  const [activeNav, setActiveNav] = useState("logbook");
  const [view, setView] = useState<View>("list");
  const [selectedEntry, setSelectedEntry] = useState<LogbookEntry | null>(null);
  const [filterType, setFilterType] = useState("All");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(BLANK_FORM);

  const { data: entries = [], isLoading } = useQuery<LogbookEntry[]>({ queryKey: ["/api/logbook"] });

  const createMutation = useMutation({
    mutationFn: (data: object) => apiRequest("POST", "/api/logbook", data).then(r => r.json()),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/logbook"] }); setView("list"); setForm(BLANK_FORM); },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/logbook/${id}`),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["/api/logbook"] }); setSelectedEntry(null); setView("list"); },
  });

  const filtered = entries.filter(e => {
    const matchType = filterType === "All" || e.entryType?.toLowerCase() === filterType.toLowerCase();
    const matchSearch = !search || e.workPerformed?.toLowerCase().includes(search.toLowerCase()) || e.tailNumber?.toLowerCase().includes(search.toLowerCase());
    return matchType && matchSearch;
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      laborHours: parseFloat(form.laborHours) || 0,
      airframeTime: parseFloat(form.airframeTime) || 0,
    });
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

      {/* ── MAIN ── */}
      <main className="main-content">

        {/* Topbar */}
        <div className="topbar">
          <div className="topbar-title">
            <BookOpen size={15} style={{ color: "var(--gold-bright)" }}/>
            FAA Maintenance Logbook
            <span className="topbar-badge">{entries.length} ENTRIES</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button className="btn-outline" style={{ fontSize: 11, padding: "5px 12px", display: "flex", alignItems: "center", gap: 5 }}>
              <Download size={11}/> Export PDF
            </button>
            <button data-testid="btn-new-entry" className="btn-gold" style={{ fontSize: 11, padding: "6px 14px" }} onClick={() => setView("new")}>
              <Plus size={12}/> New Entry
            </button>
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>

          {/* Left: entry list */}
          <div style={{ width: "min(320px, 100%)", flexShrink: 0, borderRight: "1px solid rgba(255,255,255,0.07)", background: "rgba(13,17,23,0.85)", display: "flex", flexDirection: "column" }}>
            {/* Search + filter */}
            <div style={{ padding: "10px 12px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <div style={{ position: "relative", marginBottom: 8 }}>
                <Search size={13} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)" }}/>
                <input data-testid="input-search"
                  value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search entries..."
                  className="input-field" style={{ paddingLeft: 30, fontSize: 12 }}/>
              </div>
              <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                {ENTRY_TYPES.map(t => (
                  <button key={t}
                    data-testid={`filter-${t.toLowerCase()}`}
                    onClick={() => setFilterType(t)}
                    style={{
                      padding: "3px 9px", borderRadius: 4, fontSize: 10, cursor: "pointer",
                      background: filterType === t ? "rgba(200,150,30,0.15)" : "rgba(255,255,255,0.04)",
                      border: `1px solid ${filterType === t ? "rgba(200,150,30,0.4)" : "rgba(255,255,255,0.08)"}`,
                      color: filterType === t ? "var(--gold-bright)" : "rgba(255,255,255,0.5)",
                      fontFamily: "var(--font-display)", fontWeight: 600, letterSpacing: "0.04em",
                    }}
                  >{t}</button>
                ))}
              </div>
            </div>

            {/* Entries */}
            <div className="scroll-y" style={{ flex: 1 }}>
              {isLoading ? (
                <div style={{ padding: "20px", textAlign: "center", color: "var(--text-muted)", fontSize: 12 }}>Loading...</div>
              ) : filtered.length === 0 ? (
                <div style={{ padding: "24px 16px", textAlign: "center", color: "var(--text-muted)", fontSize: 12, lineHeight: 1.6 }}>No entries found.</div>
              ) : filtered.map(entry => (
                <div key={entry.id}
                  data-testid={`entry-${entry.id}`}
                  className={`logbook-card ${selectedEntry?.id === entry.id ? "selected" : ""}`}
                  style={{ margin: "6px 8px" }}
                  onClick={() => { setSelectedEntry(entry); setView("detail"); }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                    <span style={{
                      fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase",
                      padding: "2px 7px", borderRadius: 3,
                      background: `${TYPE_COLORS[entry.entryType] ?? "#666"}20`,
                      border: `1px solid ${TYPE_COLORS[entry.entryType] ?? "#666"}40`,
                      color: TYPE_COLORS[entry.entryType] ?? "#aaa",
                    }}>{entry.entryType}</span>
                    <span style={{ fontSize: 10, color: "var(--text-muted)" }}>{entry.date}</span>
                  </div>
                  <div style={{ fontSize: 13, color: "rgba(255,255,255,0.85)", lineHeight: 1.4, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", wordBreak: "break-word", overflowWrap: "break-word", minWidth: 0 }}>
                    {entry.workPerformed}
                  </div>
                  <div style={{ display: "flex", gap: 10, marginTop: 6, fontSize: 10, color: "var(--text-muted)" }}>
                    <span>{entry.system}</span>
                    <span>·</span>
                    <span>{entry.tailNumber}</span>
                    {entry.laborHours && <><span>·</span><span>{entry.laborHours}h</span></>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right: detail / new form */}
          <div className="scroll-y" style={{ flex: 1, padding: "20px 24px" }}>

            {/* New entry form */}
            {view === "new" && (
              <form onSubmit={handleSubmit} style={{ maxWidth: 660 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
                  <div className="page-header">New Logbook Entry</div>
                  <button type="button" onClick={() => setView("list")} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer" }}><X size={16}/></button>
                </div>

                {/* Aircraft info */}
                <div className="panel" style={{ padding: 16, marginBottom: 14 }}>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 12, fontFamily: "var(--font-display)" }}>Aircraft Information</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
                    {[
                      { label: "TAIL NUMBER", key: "tailNumber" },
                      { label: "AIRCRAFT TYPE", key: "aircraftType" },
                      { label: "DATE", key: "date", type: "date" },
                    ].map(f => (
                      <div key={f.key}>
                        <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>{f.label}</label>
                        <input type={f.type ?? "text"} className="input-field" value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} required/>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginTop: 10 }}>
                    <div>
                      <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>ENTRY TYPE</label>
                      <select className="input-field" value={form.entryType} onChange={e => setForm(p => ({ ...p, entryType: e.target.value }))}>
                        {["Maintenance","Inspection","Repair","Overhaul"].map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>SYSTEM</label>
                      <select className="input-field" value={form.system} onChange={e => setForm(p => ({ ...p, system: e.target.value }))}>
                        {["Engine","Airframe","Fuel","Avionics","Propeller","Landing Gear","Electrical","Hydraulics"].map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Work performed */}
                <div className="panel" style={{ padding: 16, marginBottom: 14 }}>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 12, fontFamily: "var(--font-display)" }}>Work Performed</div>
                  <textarea data-testid="input-work" required
                    value={form.workPerformed} onChange={e => setForm(p => ({ ...p, workPerformed: e.target.value }))}
                    placeholder="Describe the maintenance work performed in detail..."
                    rows={4} className="input-field" style={{ resize: "vertical", lineHeight: 1.6, marginBottom: 10 }}/>
                  <textarea
                    value={form.partsUsed} onChange={e => setForm(p => ({ ...p, partsUsed: e.target.value }))}
                    placeholder="Parts used (part numbers, quantities)..."
                    rows={2} className="input-field" style={{ resize: "vertical", lineHeight: 1.6 }}/>
                </div>

                {/* Mechanic info */}
                <div className="panel" style={{ padding: 16, marginBottom: 14 }}>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 12, fontFamily: "var(--font-display)" }}>Mechanic Information</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10 }}>
                    {[
                      { label: "MECHANIC NAME", key: "mechanicName", placeholder: "Full name" },
                      { label: "CERT / LICENSE #", key: "mechanicCert", placeholder: "A&P cert number" },
                      { label: "LABOR HOURS", key: "laborHours", placeholder: "e.g. 2.5" },
                    ].map(f => (
                      <div key={f.key}>
                        <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>{f.label}</label>
                        <input className="input-field" value={(form as any)[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder}/>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginTop: 10 }}>
                    <div>
                      <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>AIRFRAME TOTAL TIME</label>
                      <input className="input-field" value={form.airframeTime} onChange={e => setForm(p => ({ ...p, airframeTime: e.target.value }))} placeholder="e.g. 1336.5"/>
                    </div>
                    <div>
                      <label style={{ fontSize: 10, color: "var(--text-muted)", display: "block", marginBottom: 5, fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}>AD COMPLIANCE</label>
                      <select className="input-field" value={form.adCompliance} onChange={e => setForm(p => ({ ...p, adCompliance: e.target.value }))}>
                        <option value="no">Not applicable</option>
                        <option value="yes">AD complied with</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", gap: 10 }}>
                  <button type="submit" data-testid="btn-submit"
                    disabled={createMutation.isPending}
                    className="btn-gold" style={{ flex: 1, justifyContent: "center", padding: "12px", fontSize: 13 }}>
                    {createMutation.isPending ? "Saving..." : <><CheckCircle size={13}/> Save Logbook Entry</>}
                  </button>
                  <button type="button" className="btn-outline" style={{ padding: "12px 20px", fontSize: 13 }} onClick={() => setView("list")}>Cancel</button>
                </div>

                <p style={{ fontSize: 11, color: "var(--text-muted)", textAlign: "center", marginTop: 12, lineHeight: 1.5 }}>
                  All entries are stored in FAA-compliant format. Export to PDF for official maintenance records.
                </p>
              </form>
            )}

            {/* Entry detail */}
            {view === "detail" && selectedEntry && (
              <div style={{ maxWidth: 660 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
                  <button onClick={() => setView("list")} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                    <ChevronLeft size={13}/> All Entries
                  </button>
                  <button data-testid="btn-delete"
                    onClick={() => deleteMutation.mutate(selectedEntry.id)}
                    style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 12px", borderRadius: 5, background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444", fontSize: 11, cursor: "pointer", fontFamily: "var(--font-display)" }}>
                    <Trash2 size={11}/> Delete
                  </button>
                </div>

                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 }}>
                  <div>
                    <div className="page-header">{selectedEntry.entryType} Record</div>
                    <div className="page-subtitle">{selectedEntry.aircraftType} · {selectedEntry.tailNumber} · {selectedEntry.date}</div>
                  </div>
                  <span style={{
                    fontSize: 10, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.08em",
                    padding: "4px 10px", borderRadius: 5,
                    background: `${TYPE_COLORS[selectedEntry.entryType] ?? "#666"}20`,
                    border: `1px solid ${TYPE_COLORS[selectedEntry.entryType] ?? "#666"}40`,
                    color: TYPE_COLORS[selectedEntry.entryType] ?? "#aaa",
                  }}>{selectedEntry.entryType.toUpperCase()}</span>
                </div>

                <div className="panel" style={{ padding: 16, marginBottom: 12 }}>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 8, fontFamily: "var(--font-display)" }}>Work Performed</div>
                  <div style={{ fontSize: 13, lineHeight: 1.65, color: "rgba(255,255,255,0.85)" }}>{selectedEntry.workPerformed}</div>
                  {selectedEntry.partsUsed && (
                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                      <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 6, fontFamily: "var(--font-display)" }}>Parts Used</div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.65)" }}>{selectedEntry.partsUsed}</div>
                    </div>
                  )}
                </div>

                <div className="panel" style={{ padding: 16, marginBottom: 12 }}>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10, fontFamily: "var(--font-display)" }}>Mechanic Details</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
                    {[
                      { label: "System",         val: selectedEntry.system },
                      { label: "Labor Hours",     val: selectedEntry.laborHours ? `${selectedEntry.laborHours} hrs` : "—" },
                      { label: "Mechanic",        val: selectedEntry.mechanicName || "—" },
                      { label: "Certificate #",   val: selectedEntry.mechanicCert || "—" },
                      { label: "Airframe Time",   val: selectedEntry.airframeTime ? `${selectedEntry.airframeTime} hrs` : "—" },
                      { label: "AD Compliance",   val: selectedEntry.adCompliance === "yes" ? "Complied" : "N/A", cls: selectedEntry.adCompliance === "yes" ? "green" : "" },
                    ].map(row => (
                      <div key={row.label}>
                        <div style={{ fontSize: 10, color: "var(--text-muted)", marginBottom: 2, fontFamily: "var(--font-display)", letterSpacing: "0.05em" }}>{row.label}</div>
                        <div style={{ fontSize: 13, color: (row as any).cls === "green" ? "var(--green)" : "rgba(255,255,255,0.85)" }}>{row.val}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {selectedEntry.notes && (
                  <div className="panel" style={{ padding: 14 }}>
                    <div style={{ fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 8, fontFamily: "var(--font-display)" }}>Notes</div>
                    <div style={{ fontSize: 13, color: "rgba(255,255,255,0.7)", lineHeight: 1.6 }}>{selectedEntry.notes}</div>
                  </div>
                )}
              </div>
            )}

            {/* Empty state */}
            {view === "list" && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 14 }}>
                <div style={{ width: 60, height: 60, borderRadius: 14, background: "rgba(200,150,30,0.1)", border: "1px solid rgba(200,150,30,0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <BookOpen size={26} style={{ color: "var(--gold-bright)" }}/>
                </div>
                <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 15, letterSpacing: "0.05em" }}>FAA MAINTENANCE LOGBOOK</div>
                <div style={{ fontSize: 13, color: "var(--text-muted)", textAlign: "center", maxWidth: 300, lineHeight: 1.6 }}>
                  Select an entry to view, or create a new FAA-compliant maintenance record for your aircraft.
                </div>
                <button className="btn-gold" onClick={() => setView("new")} style={{ marginTop: 4 }}>
                  <Plus size={13}/> Create First Entry
                </button>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
