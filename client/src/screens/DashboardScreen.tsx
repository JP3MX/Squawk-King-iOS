import { useQuery } from "@tanstack/react-query";
import { useScreenStack } from "@/lib/screenStack";
import { useAuth } from "@/context/AuthContext";
import { useAircraft } from "@/context/AircraftContext";
import { DS } from "@/lib/ds";
import Cessna3D from "@/components/Cessna3D";
import { resolveAircraftModelKey } from "@/lib/aircraftModels";
import { CockpitFrame } from "@/components/CockpitFrame";
import type { Aircraft } from "@shared/schema";

export function DashboardScreen() {
  const { push } = useScreenStack();
  const { logout } = useAuth();
  const { selectedAircraftTail, selectedAircraftType } = useAircraft();
  const { data: fleet = [] } = useQuery<Aircraft[]>({ queryKey: ["/api/fleet"] });

  const tail = selectedAircraftTail || "N172SK";
  const type = selectedAircraftType || "SELECT AIRCRAFT";

  return (
    <CockpitFrame
      title="AIRCRAFT DIAGNOSTIC CENTER"
      subtitle={`${fleet.length} AIRCRAFT CONNECTED · ${tail}`}
      onMenu={logout}
      footer={<CommandDeck onNavigate={push} />}
    >
      <button className="hero-display" onClick={() => push("workspace")}>
        <div className="hud-grid" />
        <div className="hud-topline">
          <span>LIVE AIRFRAME VIEW</span><b>{tail}</b><span>{type}</span>
        </div>
        <div className="model-stage">
          <div className="target-ring ring-one"/><div className="target-ring ring-two"/>
          <div className="target-crosshair" />
          <Cessna3D width="100%" height="100%" aircraftKey={resolveAircraftModelKey(selectedAircraftType)} showSwitcher={false} />
        </div>
        <div className="hud-readouts">
          <div><small>STATUS</small><strong>READY</strong></div>
          <div><small>ATA CHS</small><strong>09 ONLINE</strong></div>
          <div><small>MODEL</small><strong>{type}</strong></div>
        </div>
      </button>
      <style>{`
        .hero-display{display:flex;flex-direction:column;width:100%;min-height:340px;padding:0;border:0;color:#eef6fa;background:transparent;cursor:pointer;text-align:left;position:relative;overflow:hidden}
        .hud-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(0,178,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(0,178,255,.07) 1px,transparent 1px);background-size:28px 28px;mask-image:linear-gradient(to bottom,black,transparent 86%)}
        .hud-topline{position:relative;z-index:2;display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;padding:10px 14px;border-bottom:1px solid rgba(0,168,255,.22);font-family:${DS.fontMono};font-size:8px;letter-spacing:.12em;color:#73a6bd}.hud-topline b{font-family:${DS.fontDisplay};font-size:14px;color:#f2b431}.hud-topline span:last-child{text-align:right}
        .model-stage{position:relative;height:245px;z-index:1}.model-stage canvas{filter:saturate(.72) contrast(1.08)}
        .target-ring{position:absolute;z-index:3;left:50%;top:50%;border:1px solid rgba(245,180,45,.55);border-radius:50%;pointer-events:none}.ring-one{width:132px;height:132px;transform:translate(-50%,-50%)}.ring-two{width:186px;height:186px;transform:translate(-50%,-50%);border-style:dashed;opacity:.45}
        .target-crosshair{position:absolute;z-index:3;left:50%;top:50%;width:220px;height:1px;background:linear-gradient(90deg,transparent,#f2b431,transparent);transform:translate(-50%,-50%);pointer-events:none}.target-crosshair:after{content:"";position:absolute;left:50%;top:-110px;width:1px;height:220px;background:linear-gradient(transparent,#f2b431,transparent)}
        .hud-readouts{position:relative;z-index:4;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid rgba(0,168,255,.22);background:rgba(0,5,8,.75)}.hud-readouts div{padding:9px 12px;border-right:1px solid rgba(255,255,255,.07)}.hud-readouts div:last-child{border-right:0}.hud-readouts small{display:block;font:8px ${DS.fontMono};letter-spacing:.14em;color:#607788}.hud-readouts strong{display:block;margin-top:3px;font:10px ${DS.fontDisplay};color:#e9eef3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      `}</style>
    </CockpitFrame>
  );
}

function CommandDeck({ onNavigate }: { onNavigate: (screen: any) => void }) {
  const commands = [
    ["DIAGNOSE", "IA GUIDED · ATA CHAPTERS", "troubleshoot", true],
    ["AIRCRAFT", "3D ATA SYSTEM WORKSPACE", "workspace", false],
    ["LOGBOOK", "CREATE MAINTENANCE ENTRY", "logbook", false],
    ["FLEET", "SELECT OR ADD AIRCRAFT", "aircraft_browser", false],
  ] as const;
  return (
    <div className="command-deck">
      <div className="command-header"><span>MAINTENANCE CONTROL PANEL</span><b>SELECT FUNCTION</b></div>
      <div className="command-grid">
        {commands.map(([label, sub, screen, primary]) => (
          <button key={label} className={primary ? "command-key primary" : "command-key"} onClick={() => onNavigate(screen)}>
            <i>{primary ? "●" : "◆"}</i><span><strong>{label}</strong><small>{sub}</small></span><em>›</em>
          </button>
        ))}
      </div>
      <style>{`
        .command-deck{padding:12px}.command-header{display:flex;justify-content:space-between;font:8px ${DS.fontMono};letter-spacing:.14em;color:#6e8798;margin-bottom:10px}.command-header b{color:#d6aa3d}
        .command-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.command-key{min-height:55px;display:grid;grid-template-columns:22px 1fr 12px;align-items:center;gap:8px;text-align:left;color:#dce5ea;border:1px solid #2a3942;border-radius:5px;background:linear-gradient(180deg,rgba(22,39,49,.92),rgba(4,11,15,.95));box-shadow:inset 0 1px rgba(255,255,255,.05),0 5px 10px #000;cursor:pointer;padding:8px 10px}.command-key.primary{border-color:#b88a28;background:linear-gradient(180deg,rgba(84,59,10,.9),rgba(21,14,3,.98))}.command-key i{color:#d5a93b;font-style:normal}.command-key strong{display:block;font:11px ${DS.fontDisplay};letter-spacing:.06em}.command-key small{display:block;margin-top:3px;font:7px ${DS.fontMono};letter-spacing:.08em;color:#718796}.command-key em{font-style:normal;font-size:18px;color:#cfac51}@media(max-width:520px){.command-grid{grid-template-columns:1fr}.command-header{font-size:7px}}
      `}</style>
    </div>
  );
}
