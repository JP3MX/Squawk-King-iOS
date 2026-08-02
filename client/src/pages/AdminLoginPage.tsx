import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { DS } from "@/lib/ds";

export default function AdminLoginPage() {
  const { user, login, logout, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && user?.role === "admin") navigate("/admin/panel");
  }, [user, isLoading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      const res = await fetch("/api/auth/me", { credentials: "include" });
      const data = await res.json();
      if (data.user?.role !== "admin") {
        await logout();
        setError("This account does not have administrator access.");
        return;
      }
      navigate("/admin/panel");
    } catch (err: any) {
      setError(err.message ?? "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100dvh", background: DS.bg, color: DS.text, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "100%", maxWidth: 400, background: DS.navyMid, border: `1px solid ${DS.electricBorder}`, borderRadius: 12, padding: 28 }}>
        <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.2em", color: DS.electric, marginBottom: 8 }}>ADMINISTRATOR</div>
        <h1 style={{ fontFamily: DS.fontDisplay, fontSize: 24, margin: "0 0 6px" }}>Control Panel</h1>
        <p style={{ fontSize: 13, color: DS.textMuted, marginBottom: 24 }}>Authorized personnel only</p>

        {error && (
          <div style={{ padding: 12, background: DS.redDim, border: `1px solid ${DS.red}`, borderRadius: 8, color: DS.red, fontSize: 13, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label style={labelStyle}>Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required style={inputStyle} />
          <label style={{ ...labelStyle, marginTop: 14 }}>Password</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required style={inputStyle} />
          <button type="submit" disabled={loading} style={{
            width: "100%", marginTop: 20, height: 48, borderRadius: 8, border: "none",
            background: DS.electric, color: DS.bg, fontWeight: 700, cursor: loading ? "wait" : "pointer",
            opacity: loading ? 0.6 : 1,
          }}>
            {loading ? "Signing in..." : "Admin Sign In"}
          </button>
        </form>

        <button onClick={() => navigate("/")} style={{ marginTop: 16, background: "none", border: "none", color: DS.textMuted, fontSize: 12, cursor: "pointer", width: "100%" }}>
          ← Back to user login
        </button>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: "block", fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", color: DS.textMuted, marginBottom: 6 };
const inputStyle: React.CSSProperties = {
  width: "100%", height: 44, padding: "0 12px", boxSizing: "border-box",
  background: DS.navy, border: `1px solid ${DS.border}`, borderRadius: 6, color: DS.text, outline: "none",
};