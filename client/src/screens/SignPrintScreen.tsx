import { useRef, useState, useEffect } from "react";
import { useScreenStack } from "@/lib/screenStack";
import { DS, bigBtn } from "@/lib/ds";
import { ScreenShell, SectionPad } from "@/components/ScreenShell";

export function SignPrintScreen() {
  const { current, pop } = useScreenStack();
  const { entry, tailNumber, aircraftType } = (current.params || {}) as any;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [signing, setSigning] = useState(false);
  const [signed, setSigned] = useState(false);
  const [typedName, setTypedName] = useState("");
  const [signMode, setSignMode] = useState<"draw" | "type">("type");
  const isDrawing = useRef(false);

  useEffect(() => {
    if (signMode !== "draw" || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d")!;
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";

    const getPos = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      if ("touches" in e) return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
      return { x: (e as MouseEvent).clientX - rect.left, y: (e as MouseEvent).clientY - rect.top };
    };
    const start = (e: MouseEvent | TouchEvent) => { isDrawing.current = true; const p = getPos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); };
    const draw = (e: MouseEvent | TouchEvent) => { if (!isDrawing.current) return; const p = getPos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); };
    const end = () => { isDrawing.current = false; };
    canvas.addEventListener("mousedown", start); canvas.addEventListener("mousemove", draw); canvas.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: true }); canvas.addEventListener("touchmove", draw, { passive: true }); canvas.addEventListener("touchend", end);
    return () => {
      canvas.removeEventListener("mousedown", start); canvas.removeEventListener("mousemove", draw); canvas.removeEventListener("mouseup", end);
      canvas.removeEventListener("touchstart", start); canvas.removeEventListener("touchmove", draw); canvas.removeEventListener("touchend", end);
    };
  }, [signMode]);

  const clearCanvas = () => { if (!canvasRef.current) return; const ctx = canvasRef.current.getContext("2d")!; ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height); };
  const isReadyToSign = signMode === "type" ? typedName.trim().length > 2 : true;

  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const entryTypeLabels: Record<string, string> = { annual: "ANNUAL INSPECTION", "100hour": "100-HOUR INSPECTION", repair: "MAINTENANCE/REPAIR", unscheduled: "UNSCHEDULED MAINTENANCE", ad_compliance: "AIRWORTHINESS DIRECTIVE COMPLIANCE" };

  return (
    <ScreenShell>
      <div style={{ padding: "24px 20px 8px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: DS.text, margin: 0 }}>Sign & Print</h1>
        <button onClick={() => window.print()} style={{ background: DS.amber, border: "none", borderRadius: 8, padding: "10px 18px", color: "#0b0d10", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
          🖨️ Print
        </button>
      </div>

      {/* Print preview area */}
      <div className="print-preview" style={{ margin: "0 20px 20px", background: "#fff", borderRadius: 12, padding: "28px 28px", color: "#1a1a1a", fontFamily: "Georgia, serif" }}>
        {/* Header */}
        <div style={{ borderBottom: "2px solid #1a1a1a", paddingBottom: 14, marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 800, textAlign: "center", margin: "0 0 4px", textTransform: "uppercase", letterSpacing: "0.08em" }}>
            {entryTypeLabels[entry?.entryType] || "MAINTENANCE LOG"}
          </h2>
          <p style={{ textAlign: "center", fontSize: 12, color: "#555", margin: 0 }}>JP3 Aviation — Squawk King IA</p>
        </div>

        {/* Aircraft info */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 20px", marginBottom: 16, fontSize: 14 }}>
          <div><strong>Aircraft:</strong> {aircraftType}</div>
          <div><strong>Tail Number:</strong> {tailNumber}</div>
          <div><strong>Date:</strong> {entry?.date}</div>
          <div><strong>Hobbs/Tach:</strong> {entry?.hobbsTime || "N/A"}</div>
        </div>

        {/* Work performed */}
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 6px" }}>Work Performed</p>
          <p style={{ fontSize: 14, lineHeight: 1.65, margin: 0 }}>{entry?.workPerformed}</p>
        </div>

        {/* Steps */}
        {entry?.steps?.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 6px" }}>Steps Taken</p>
            <ol style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.65 }}>
              {entry.steps.map((s: any, i: number) => <li key={i}>{s.text}</li>)}
            </ol>
          </div>
        )}

        {/* Parts */}
        {entry?.parts?.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 6px" }}>Parts Used</p>
            <table style={{ width: "100%", fontSize: 13, borderCollapse: "collapse" }}>
              <thead><tr style={{ background: "#f0f0f0" }}><th style={{ padding: "4px 8px", textAlign: "left" }}>Part #</th><th style={{ padding: "4px 8px", textAlign: "left" }}>Description</th><th style={{ padding: "4px 8px", textAlign: "right" }}>Qty</th></tr></thead>
              <tbody>{entry.parts.map((p: any, i: number) => <tr key={i} style={{ borderBottom: "1px solid #e0e0e0" }}><td style={{ padding: "4px 8px" }}>{p.partNumber}</td><td style={{ padding: "4px 8px" }}>{p.description}</td><td style={{ padding: "4px 8px", textAlign: "right" }}>{p.qty}</td></tr>)}</tbody>
            </table>
          </div>
        )}

        {/* Additional work */}
        {entry?.additionalWork && (
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 4px" }}>Additional Work Required</p>
            <p style={{ fontSize: 14, margin: 0 }}>{entry.additionalWork}</p>
          </div>
        )}

        {/* References */}
        {entry?.references && (
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontWeight: 700, fontSize: 13, textTransform: "uppercase", letterSpacing: "0.06em", margin: "0 0 4px" }}>References</p>
            <p style={{ fontSize: 14, margin: 0 }}>{entry.references}</p>
          </div>
        )}

        {/* Certification statement */}
        <div style={{ borderTop: "1px solid #ccc", paddingTop: 14, marginTop: 8 }}>
          <p style={{ fontSize: 13, lineHeight: 1.65, margin: "0 0 16px", fontStyle: "italic" }}>
            I certify that this aircraft has been inspected in accordance with the above described maintenance and was found to be in airworthy condition. Return to service: FAR 43.9 / 43.11 as applicable.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, fontSize: 13 }}>
            <div>
              <p style={{ margin: "0 0 4px" }}><strong>Mechanic:</strong> {entry?.mechanicName}</p>
              <p style={{ margin: 0 }}><strong>Certificate #:</strong> {entry?.mechCertNumber}</p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <p style={{ margin: "0 0 4px", fontWeight: 700 }}>Signature:</p>
              {signed && signMode === "type" && <p style={{ fontFamily: "cursive", fontSize: 22, margin: 0 }}>{typedName}</p>}
              {signed && signMode === "draw" && <p style={{ fontSize: 13, color: "#555", margin: 0 }}>[Signed digitally on {today}]</p>}
              {!signed && <div style={{ borderBottom: "1px solid #999", height: 28 }} />}
              <p style={{ margin: "4px 0 0", fontSize: 12, color: "#777" }}>Date: {entry?.date || today}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Signature controls (hidden on print) */}
      <SectionPad>
        <div className="no-print">
          <p style={{ fontSize: 13, color: DS.textMuted, letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 10 }}>Sign This Entry</p>

          {/* Mode toggle */}
          <div style={{ display: "flex", marginBottom: 14, background: DS.surface2, borderRadius: 8, padding: 3 }}>
            {(["type", "draw"] as const).map(m => (
              <button key={m} onClick={() => setSignMode(m)}
                style={{ flex: 1, height: 40, borderRadius: 6, border: "none", background: signMode === m ? DS.amber : "transparent", color: signMode === m ? "#0b0d10" : DS.textMuted, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
                {m === "type" ? "Type Name" : "Draw Signature"}
              </button>
            ))}
          </div>

          {signMode === "type" ? (
            <input value={typedName} onChange={e => setTypedName(e.target.value)}
              style={{ width: "100%", height: 56, background: DS.surface2, border: `1px solid ${DS.border}`, borderRadius: DS.radiusSm, color: DS.text, fontSize: 20, fontFamily: "cursive", padding: "0 16px", outline: "none", boxSizing: "border-box", marginBottom: 14 }}
              placeholder="Type your full name" />
          ) : (
            <div style={{ marginBottom: 14 }}>
              <canvas ref={canvasRef} width={window.innerWidth - 40} height={110} style={{ background: "#fff", borderRadius: DS.radiusSm, width: "100%", display: "block", touchAction: "none", cursor: "crosshair" }} />
              <button onClick={clearCanvas} style={{ background: "none", border: "none", color: DS.textMuted, fontSize: 13, cursor: "pointer", marginTop: 6 }}>Clear</button>
            </div>
          )}

          <button onClick={() => setSigned(true)} disabled={!isReadyToSign}
            style={{ ...bigBtn("primary"), marginBottom: 12, opacity: isReadyToSign ? 1 : 0.4 }}>
            {signed ? "✓ Signed" : "Apply Signature"}
          </button>

          <button onClick={pop} style={{ ...bigBtn("ghost") }}>Back to Logbook</button>
        </div>
      </SectionPad>
    </ScreenShell>
  );
}
