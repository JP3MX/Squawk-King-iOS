import { useScreenStack } from "@/lib/screenStack";
import { useAircraft } from "@/context/AircraftContext";
import { DS } from "@/lib/ds";
import Cessna3D from "@/components/Cessna3D";
import { resolveAircraftModelKey } from "@/lib/aircraftModels";
import { CockpitFrame } from "@/components/CockpitFrame";
import { ATA_SYSTEMS } from "@shared/ataChapters";

export function WorkspaceScreen() {
  const { push } = useScreenStack();
  const { selectedAircraftTail, selectedAircraftType, selectedSystem, setSelectedSystem } = useAircraft();
  const tail = selectedAircraftTail || "N172SK";
  const type = selectedAircraftType || "AIRCRAFT NOT SELECTED";

  return (
    <CockpitFrame title={`${tail} · ATA SYSTEM VIEW`} subtitle={type} status={selectedSystem ? "ATA CHAPTER ISOLATED" : "AIRFRAME ONLINE"}
      footer={<SystemPanel active={selectedSystem} onSelect={setSelectedSystem} onDiagnose={() => push("troubleshoot")} onLogbook={() => push("logbook")} />}
    >
      <div className="workspace-display">
        <div className="workspace-grid" />
        <div className="workspace-label left">ROTATE / INSPECT</div>
        <div className="workspace-label right">{selectedSystem || "FULL AIRFRAME"}</div>
        <div className="workspace-model"><Cessna3D width="100%" height="100%" aircraftKey={resolveAircraftModelKey(selectedAircraftType)} selectedSystem={selectedSystem} showSwitcher={false}/></div>
        <div className="workspace-reticle"><span/><span/><i/></div>
      </div>
      <style>{`
        .workspace-display{position:relative;min-height:360px;overflow:hidden}.workspace-grid{position:absolute;inset:0;background-image:linear-gradient(rgba(0,178,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(0,178,255,.07) 1px,transparent 1px);background-size:32px 32px}.workspace-model{position:absolute;inset:24px 0 0}.workspace-label{position:absolute;top:10px;z-index:3;font:8px ${DS.fontMono};letter-spacing:.15em;color:#6f94a7}.workspace-label.left{left:12px}.workspace-label.right{right:12px;color:#d5ad45}.workspace-reticle{position:absolute;left:50%;top:52%;z-index:4;width:210px;height:210px;border:1px dashed rgba(220,171,56,.48);border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}.workspace-reticle span:first-child{position:absolute;left:-30px;right:-30px;top:50%;height:1px;background:linear-gradient(90deg,transparent,#d6a839,transparent)}.workspace-reticle span:nth-child(2){position:absolute;top:-30px;bottom:-30px;left:50%;width:1px;background:linear-gradient(transparent,#d6a839,transparent)}.workspace-reticle i{position:absolute;width:7px;height:7px;border:1px solid #e6bd4d;border-radius:50%;left:50%;top:50%;transform:translate(-50%,-50%);box-shadow:0 0 10px #c79024}
      `}</style>
    </CockpitFrame>
  );
}

function SystemPanel({ active, onSelect, onDiagnose, onLogbook }: { active: string | null; onSelect: (system: string | null) => void; onDiagnose: () => void; onLogbook: () => void }) {
  return <div className="system-panel">
    <div className="system-strip">{ATA_SYSTEMS.map((chapter) => (
      <button
        key={chapter.code}
        className={active === chapter.label ? "system-chip active" : "system-chip"}
        onClick={() => onSelect(active === chapter.label ? null : chapter.label)}
        title={chapter.label}
      >
        <b>ATA {chapter.code}</b>
        <span>{chapter.title}</span>
      </button>
    ))}</div>
    <div className="system-actions"><button onClick={onDiagnose}>START DIAGNOSIS</button><button onClick={onLogbook}>LOGBOOK ENTRY</button></div>
    <style>{`
      .system-panel{padding:11px}.system-strip{display:flex;gap:7px;overflow-x:auto;padding-bottom:9px;scrollbar-width:none}.system-chip{min-width:96px;height:48px;padding:5px 7px;border:1px solid #2b3d47;border-radius:4px;background:linear-gradient(#18262e,#071014);color:#9baab3;cursor:pointer;text-align:left}.system-chip.active{border-color:#c3942e;color:#f1c75a;box-shadow:inset 0 0 18px rgba(210,157,40,.17)}.system-chip b{display:block;font:7px ${DS.fontMono};color:#617987;letter-spacing:.06em}.system-chip span{display:block;margin-top:5px;font:9px ${DS.fontDisplay};white-space:nowrap}.system-actions{display:grid;grid-template-columns:1.5fr 1fr;gap:8px}.system-actions button{height:43px;border-radius:4px;border:1px solid #9b7427;background:linear-gradient(#82601d,#2f2108);color:#ffe29a;font:10px ${DS.fontDisplay};letter-spacing:.08em;cursor:pointer}.system-actions button+button{border-color:#33454f;background:linear-gradient(#17272f,#071014);color:#b7c7cf}@media(max-width:520px){.system-actions{grid-template-columns:1fr}}
    `}</style>
  </div>;
}
