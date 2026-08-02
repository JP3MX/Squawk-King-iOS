import { useEffect, useRef, useState } from "react";
import { useScreenStack } from "@/lib/screenStack";
import { useAircraft } from "@/context/AircraftContext";
import { DS } from "@/lib/ds";

const SYSTEMS = [
  "All Systems", "Fuel System", "Ignition System", "Electrical System", "Landing Gear",
  "Flight Controls", "Engine / Powerplant", "Pitot-Static", "Vacuum / Gyros", "Propeller",
];

type MenuView = "main" | "systems";

export function WorkspaceMenu() {
  const { push } = useScreenStack();
  const { selectedSystem, setSelectedSystem } = useAircraft();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<MenuView>("main");
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setView("main");
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const go = (screen: Parameters<typeof push>[0]) => {
    setOpen(false);
    setView("main");
    push(screen);
  };

  const pickSystem = (sys: string) => {
    setSelectedSystem(sys === "All Systems" ? null : sys);
    setOpen(false);
    setView("main");
  };

  const sysLabel = selectedSystem || "All Systems";

  return (
    <div ref={rootRef} style={{ position: "relative" }}>
      <button
        onClick={() => { setOpen(o => !o); setView("main"); }}
        style={menuBtn}
        aria-expanded={open}
      >
        Menu ▾
      </button>

      {open && (
        <div style={panel}>
          {view === "main" ? (
            <>
              <MenuSection label="Workspace" />
              <MenuItem
                label={`Aircraft Systems — ${sysLabel}`}
                hint="Highlight systems on 3D model"
                onClick={() => setView("systems")}
              />
              <MenuItem label="Change Aircraft" hint="Fleet & aircraft browser" onClick={() => go("aircraft_browser")} />

              <MenuSection label="Maintenance" />
              <MenuItem label="Troubleshoot" onClick={() => go("troubleshoot")} />
              <MenuItem label="Logbook" onClick={() => go("logbook")} />

              <MenuSection label="Team" />
              <MenuItem
                label="Collaboration Chat"
                hint="Talk with other mechanics"
                accent
                onClick={() => go("chat")}
              />
            </>
          ) : (
            <>
              <button onClick={() => setView("main")} style={backRow}>‹ Back to Menu</button>
              <MenuSection label="Select System" />
              {SYSTEMS.map(sys => (
                <button
                  key={sys}
                  onClick={() => pickSystem(sys)}
                  style={{
                    ...itemBtn,
                    background: (selectedSystem || "All Systems") === sys ? DS.electricDim : "transparent",
                    color: (selectedSystem || "All Systems") === sys ? DS.electric : DS.text,
                  }}
                >
                  {sys}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function MenuSection({ label }: { label: string }) {
  return (
    <div style={{
      fontFamily: DS.fontMono, fontSize: 10, letterSpacing: "0.18em", textTransform: "uppercase",
      color: DS.textMuted, padding: "10px 16px 4px",
    }}>
      {label}
    </div>
  );
}

function MenuItem({ label, hint, accent, onClick }: { label: string; hint?: string; accent?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ ...itemBtn, color: accent ? DS.electric : DS.text }}>
      <span>{label}</span>
      {hint && <span style={{ display: "block", fontSize: 11, color: DS.textMuted, marginTop: 2, fontWeight: 400 }}>{hint}</span>}
    </button>
  );
}

const menuBtn: React.CSSProperties = {
  background: DS.navy, border: `1px solid ${DS.electricBorder}`, borderRadius: DS.radius,
  color: DS.electric, fontFamily: DS.fontMono, fontSize: 12, padding: "10px 14px", cursor: "pointer",
};

const panel: React.CSSProperties = {
  position: "absolute", top: "calc(100% + 8px)", right: 0, zIndex: 60, width: 260,
  background: DS.navyMid, border: `1px solid ${DS.electricBorder}`, borderRadius: DS.radius,
  overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,0.6)", maxHeight: "70vh", overflowY: "auto",
};

const itemBtn: React.CSSProperties = {
  display: "block", width: "100%", textAlign: "left", padding: "12px 16px",
  background: "transparent", border: "none", borderBottom: `1px solid ${DS.border}`,
  fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: DS.fontUI,
};

const backRow: React.CSSProperties = {
  display: "block", width: "100%", textAlign: "left", padding: "12px 16px",
  background: DS.navy, border: "none", borderBottom: `1px solid ${DS.border}`,
  color: DS.electric, fontSize: 13, cursor: "pointer", fontFamily: DS.fontMono,
};