import type { ReactNode } from "react";
import { DS } from "@/lib/ds";

interface CockpitFrameProps {
  title: string;
  subtitle?: string;
  status?: string;
  children: ReactNode;
  footer?: ReactNode;
  onMenu?: () => void;
}

export function CockpitFrame({ title, subtitle, status = "SYSTEM READY", children, footer, onMenu }: CockpitFrameProps) {
  return (
    <div className="cockpit-shell">
      <div className="cockpit-canopy" aria-hidden="true">
        <div className="cockpit-glare" />
        <div className="cockpit-left-rail" />
        <div className="cockpit-right-rail" />
        <div className="cockpit-center-post" />
      </div>

      <header className="cockpit-topbar">
        <div>
          <div className="cockpit-brand">SQUAWK KING <span>IA</span></div>
          <div className="cockpit-subtitle">{subtitle || "FLY SMARTER · DIAGNOSE FASTER"}</div>
        </div>
        <button className="cockpit-menu" onClick={onMenu} aria-label="Open menu">
          <span /><span /><span />
        </button>
      </header>

      <main className="cockpit-stack">
        <section className="cockpit-bezel cockpit-primary">
          <div className="bezel-screw screw-tl" /><div className="bezel-screw screw-tr" />
          <div className="bezel-screw screw-bl" /><div className="bezel-screw screw-br" />
          <div className="bezel-header">
            <div>
              <div className="bezel-eyebrow">AIRCRAFT MAINTENANCE COMMAND</div>
              <h1>{title}</h1>
            </div>
            <div className="bezel-status"><i />{status}</div>
          </div>
          <div className="cockpit-screen">{children}</div>
        </section>

        {footer && (
          <section className="cockpit-bezel cockpit-secondary">
            <div className="bezel-screw screw-tl" /><div className="bezel-screw screw-tr" />
            <div className="bezel-screw screw-bl" /><div className="bezel-screw screw-br" />
            <div className="cockpit-screen cockpit-footer-screen">{footer}</div>
          </section>
        )}
      </main>

      <style>{`
        .cockpit-shell{min-height:100dvh;position:relative;overflow-x:hidden;color:${DS.text};font-family:${DS.fontUI};background:
          radial-gradient(circle at 50% 10%,rgba(65,91,120,.25),transparent 24%),
          linear-gradient(180deg,#151a21 0%,#080b10 20%,#020305 100%);padding:18px 14px 26px}
        .cockpit-shell:before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.16;background-image:repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 1px,transparent 1px 4px)}
        .cockpit-canopy{position:fixed;inset:0;pointer-events:none;z-index:0}
        .cockpit-glare{position:absolute;left:7%;right:7%;top:70px;height:58px;border-radius:50% 50% 18px 18px;background:linear-gradient(180deg,#353b43,#11151a 78%);box-shadow:0 15px 38px #000, inset 0 1px rgba(255,255,255,.14)}
        .cockpit-left-rail,.cockpit-right-rail{position:absolute;top:0;bottom:0;width:9%;background:linear-gradient(90deg,#050607,#252a30 55%,#090b0d);box-shadow:inset -3px 0 8px #000}
        .cockpit-left-rail{left:0;clip-path:polygon(0 0,100% 0,70% 100%,0 100%)}
        .cockpit-right-rail{right:0;transform:scaleX(-1);clip-path:polygon(0 0,100% 0,70% 100%,0 100%)}
        .cockpit-center-post{position:absolute;top:0;left:50%;width:18px;height:78px;transform:translateX(-50%);background:linear-gradient(90deg,#08090a,#4b5158,#0a0b0c);clip-path:polygon(24% 0,76% 0,100% 100%,0 100%);box-shadow:0 8px 12px #000}
        .cockpit-topbar,.cockpit-stack{position:relative;z-index:2;max-width:920px;margin:0 auto}
        .cockpit-topbar{display:flex;justify-content:space-between;align-items:center;padding:6px 10px 20px}
        .cockpit-brand{font-family:${DS.fontDisplay};font-size:clamp(18px,4vw,29px);font-weight:900;letter-spacing:.07em;text-shadow:0 0 16px rgba(0,168,255,.25)}
        .cockpit-brand span{color:#f3b42e}
        .cockpit-subtitle{font-family:${DS.fontMono};font-size:9px;letter-spacing:.18em;color:#8391a5;margin-top:5px}
        .cockpit-menu{width:44px;height:38px;border:1px solid #454b52;border-radius:5px;background:linear-gradient(#252b31,#0b0e11);display:grid;place-content:center;gap:4px;box-shadow:inset 0 1px rgba(255,255,255,.08),0 6px 16px #000;cursor:pointer}
        .cockpit-menu span{display:block;width:18px;height:2px;background:#d8dde4}
        .cockpit-stack{display:flex;flex-direction:column;gap:16px;padding-top:58px}
        .cockpit-bezel{position:relative;border:1px solid #454b52;border-radius:18px;padding:11px;background:linear-gradient(145deg,#353a40 0%,#111418 32%,#080a0d 70%,#282d33 100%);box-shadow:0 18px 44px rgba(0,0,0,.75),inset 0 1px rgba(255,255,255,.16),inset 0 -2px 4px #000}
        .cockpit-primary{min-height:430px}
        .cockpit-secondary{border-radius:15px;padding:9px}
        .cockpit-screen{position:relative;overflow:hidden;border:2px solid #050607;border-radius:10px;background:
          radial-gradient(circle at 50% 25%,rgba(31,74,98,.34),transparent 38%),
          linear-gradient(180deg,#07131a,#02070a 66%,#000);box-shadow:inset 0 0 0 1px #25323c,inset 0 0 36px #000,0 0 18px rgba(0,168,255,.08)}
        .cockpit-primary .cockpit-screen{min-height:340px}
        .cockpit-footer-screen{min-height:150px}
        .bezel-header{display:flex;align-items:center;justify-content:space-between;padding:4px 8px 10px;gap:12px}
        .bezel-eyebrow{font-family:${DS.fontMono};font-size:8px;color:#8a939e;letter-spacing:.18em}
        .bezel-header h1{font-family:${DS.fontDisplay};font-size:clamp(15px,3.5vw,22px);margin:3px 0 0;letter-spacing:.05em;color:#f0f4f7}
        .bezel-status{font-family:${DS.fontMono};font-size:8px;letter-spacing:.12em;color:#d7b24b;white-space:nowrap}.bezel-status i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#54e47a;box-shadow:0 0 8px #54e47a;margin-right:6px}
        .bezel-screw{position:absolute;width:8px;height:8px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#d4d8dc,#43484e 45%,#090a0b 70%);box-shadow:0 1px 2px #000}.screw-tl{top:6px;left:6px}.screw-tr{top:6px;right:6px}.screw-bl{bottom:6px;left:6px}.screw-br{bottom:6px;right:6px}
        @media (max-width:600px){.cockpit-shell{padding-left:9px;padding-right:9px}.cockpit-left-rail,.cockpit-right-rail{width:5%}.cockpit-stack{padding-top:45px}.cockpit-primary{min-height:400px}.cockpit-primary .cockpit-screen{min-height:315px}}
      `}</style>
    </div>
  );
}
