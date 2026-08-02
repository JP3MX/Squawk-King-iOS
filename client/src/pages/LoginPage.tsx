import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import jp3LogoHd from "@assets/jp3_logo_hd.png";
import MaintenanceDisclaimer from "@/components/MaintenanceDisclaimer";
import introVideo from "@assets/jp3_intro.mp4";

type AuthTab = "login" | "register" | "forgot" | "reset";

export default function LoginPage() {
  const { user, login, register, requestPasswordReset, resetPassword, isLoading } = useAuth();
  const [, navigate]   = useLocation();
  const [showLogin, setShowLogin]   = useState(false);
  const [loginVisible, setLoginVisible] = useState(false);
  const [tab, setTab]     = useState<AuthTab>("login");
  const [email, setEmail] = useState("");
  const [name, setName]   = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm]   = useState("");
  const [resetToken, setResetToken] = useState("");
  const [loading, setLoading]   = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [devResetHint, setDevResetHint] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const didReveal = useRef(false);

  // Already logged in → go to dashboard
  useEffect(() => {
    if (!isLoading && user) navigate("/dashboard");
  }, [user, isLoading, navigate]);

  const revealLogin = () => {
    if (didReveal.current) return;
    didReveal.current = true;
    setShowLogin(true);
    setTimeout(() => setLoginVisible(true), 60);
  };

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = true;
    vid.volume = 0;
    vid.play().catch(() => revealLogin());
    const onError = () => revealLogin();
    vid.addEventListener("error", onError);
    return () => vid.removeEventListener("error", onError);
  }, []);

  // Deep link from password reset email: /#/?reset=1&email=...&token=...
  useEffect(() => {
    const hash = window.location.hash;
    const query = hash.includes("?") ? hash.split("?")[1] : "";
    const params = new URLSearchParams(query);
    if (params.get("reset") === "1") {
      revealLogin();
      setTab("reset");
      const e = params.get("email");
      const t = params.get("token");
      if (e) setEmail(decodeURIComponent(e));
      if (t) setResetToken(t);
    }
  }, []);

  const skip = () => {
    if (videoRef.current) videoRef.current.pause();
    revealLogin();
  };

  const switchTab = (t: AuthTab) => {
    setTab(t);
    setFormError(null);
    setFormSuccess(null);
    setDevResetHint(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setDevResetHint(null);

    if (tab === "forgot") {
      if (!email.trim()) return;
      setLoading(true);
      try {
        const data = await requestPasswordReset(email);
        setFormSuccess(data.message);
        if (data.devResetToken) {
          setResetToken(data.devResetToken);
          setDevResetHint(data.devNote ?? "Development reset code loaded below.");
        }
      } catch (err: any) {
        setFormError(err.message ?? "Something went wrong");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (tab === "reset") {
      if (!email || !resetToken || !password) return;
      if (password !== confirm) {
        setFormError("Passwords do not match");
        return;
      }
      if (password.length < 8) {
        setFormError("Password must be at least 8 characters");
        return;
      }
      setLoading(true);
      try {
        const msg = await resetPassword(email, resetToken, password);
        setFormSuccess(msg);
        setPassword("");
        setConfirm("");
        setResetToken("");
        setTimeout(() => switchTab("login"), 2000);
      } catch (err: any) {
        setFormError(err.message ?? "Reset failed");
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email || !password) return;
    if (tab === "register" && password !== confirm) {
      setFormError("Passwords do not match");
      return;
    }
    if (tab === "register" && password.length < 8) {
      setFormError("Password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      if (tab === "login") {
        await login(email, password);
        navigate("/dashboard");
      } else {
        await register(email, name.trim() || email.split("@")[0], password);
        navigate("/dashboard");
      }
    } catch (err: any) {
      setFormError(err.message ?? "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, overflow: "hidden", background: "#000" }}>

      {/* ── INTRO VIDEO ── */}
      {!showLogin && (
        <div style={{ position: "absolute", inset: 0, zIndex: 10, background: "#000", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <video ref={videoRef} src={introVideo} autoPlay muted playsInline preload="auto"
            disablePictureInPicture onEnded={revealLogin}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
          <button onClick={skip} style={{
            position: "absolute", bottom: 28, right: 28,
            background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.15)",
            color: "rgba(200,210,220,0.6)", fontFamily: "'Inter', sans-serif",
            fontSize: 11, letterSpacing: "0.1em", padding: "7px 14px",
            borderRadius: 4, cursor: "pointer", textTransform: "uppercase", zIndex: 20,
          }}>
            Skip Intro
          </button>
        </div>
      )}

      {/* ── LOGIN / REGISTER FORM ── */}
      <div style={{
        position: "absolute", inset: 0,
        background: "radial-gradient(ellipse 100% 80% at 50% 60%, #080b14 0%, #000 80%)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        opacity: loginVisible ? 1 : 0,
        transform: loginVisible ? "translateY(0)" : "translateY(24px)",
        transition: "opacity 0.7s cubic-bezier(0.16,1,0.3,1), transform 0.7s cubic-bezier(0.16,1,0.3,1)",
        pointerEvents: loginVisible ? "auto" : "none",
        zIndex: showLogin ? 5 : 0,
        overflowY: "auto",
        padding: "32px 0",
      }}>
        {/* Background grid */}
        <div style={{
          position: "fixed", inset: 0,
          backgroundImage: "linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)",
          backgroundSize: "44px 44px",
          maskImage: "radial-gradient(ellipse 70% 70% at 50% 50%, black 40%, transparent 100%)",
          pointerEvents: "none",
        }} />
        <div style={{ position: "fixed", inset: 0, background: "radial-gradient(ellipse 50% 40% at 50% 40%, rgba(160,20,20,0.08) 0%, transparent 70%)", pointerEvents: "none" }} />

        <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 420, padding: "0 24px" }}>
          {/* Logo */}
          <div style={{ textAlign: "center", marginBottom: 28 }}>
            <img src={jp3LogoHd} alt="Squawk King IA" style={{ width: "clamp(140px, 28vw, 200px)", height: "auto", margin: "0 auto 14px", mixBlendMode: "screen", filter: "drop-shadow(0 0 16px rgba(180,20,20,0.5))", display: "block" }} />
            <div style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 400, fontSize: 11, letterSpacing: "0.25em", color: "rgba(140,150,165,0.8)", textTransform: "uppercase" }}>
              AVIATION SERVICES PLATFORM
            </div>
          </div>

          {/* Card */}
          <div style={{ background: "rgba(12,15,26,0.92)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, padding: "28px 28px 24px", backdropFilter: "blur(20px)", boxShadow: "0 24px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06)" }}>

            {/* Tab switcher — login / register only; forgot & reset are separate flows */}
            {(tab === "login" || tab === "register") && (
              <div style={{ display: "flex", background: "rgba(255,255,255,0.04)", borderRadius: 8, padding: 3, marginBottom: 24 }}>
                {(["login", "register"] as const).map(t => (
                  <button key={t} onClick={() => switchTab(t)} style={{
                    flex: 1, padding: "8px 0", borderRadius: 6, border: "none", cursor: "pointer", fontSize: 12,
                    fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase",
                    background: tab === t ? "rgba(212,169,58,0.15)" : "transparent",
                    color: tab === t ? "#d4a93a" : "rgba(140,150,165,0.6)",
                    borderBottom: tab === t ? "1px solid rgba(212,169,58,0.4)" : "1px solid transparent",
                    transition: "all 0.2s",
                  }}>
                    {t === "login" ? "Log In" : "Create Account"}
                  </button>
                ))}
              </div>
            )}

            <h2 style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, fontSize: 22, letterSpacing: "0.04em", color: "#e8eaf0", marginBottom: 4, textAlign: "center" }}>
              {tab === "login" && "Welcome Back"}
              {tab === "register" && "Create Your Account"}
              {tab === "forgot" && "Forgot Password"}
              {tab === "reset" && "Reset Password"}
            </h2>
            <p style={{ fontSize: 12, color: "rgba(140,150,165,0.7)", textAlign: "center", marginBottom: 22 }}>
              {tab === "login" && "Log in to your cockpit"}
              {tab === "register" && "Free to start — no credit card required"}
              {tab === "forgot" && "We'll send reset instructions if your email is registered"}
              {tab === "reset" && "Enter the code from your email and choose a new password"}
            </p>

            {formError && (
              <div style={{ padding: "10px 14px", background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)", borderRadius: 7, marginBottom: 16, fontSize: 12, color: "#fca5a5", lineHeight: 1.5 }}>
                {formError}
              </div>
            )}
            {formSuccess && (
              <div style={{ padding: "10px 14px", background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", borderRadius: 7, marginBottom: 16, fontSize: 12, color: "#86efac", lineHeight: 1.5 }}>
                {formSuccess}
              </div>
            )}
            {devResetHint && (
              <div style={{ padding: "10px 14px", background: "rgba(212,169,58,0.08)", border: "1px solid rgba(212,169,58,0.25)", borderRadius: 7, marginBottom: 16, fontSize: 12, color: "#d4a93a", lineHeight: 1.5 }}>
                {devResetHint}
                <button type="button" onClick={() => switchTab("reset")} style={{ display: "block", marginTop: 8, background: "none", border: "none", color: "#f0b429", cursor: "pointer", fontWeight: 700, padding: 0 }}>
                  Continue to reset →
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              {/* Name (register only) */}
              {tab === "register" && (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: "block", fontSize: 10, color: "rgba(140,150,165,0.8)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>Full Name</label>
                  <input data-testid="input-name" type="text" value={name} onChange={e => setName(e.target.value)}
                    placeholder="Your name" required
                    style={{ width: "100%", padding: "10px 12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, color: "#e8eaf0", fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", boxSizing: "border-box" }}
                    onFocus={e => (e.target.style.borderColor = "rgba(212,169,58,0.5)")}
                    onBlur={e => (e.target.style.borderColor = "rgba(255,255,255,0.1)")} />
                </div>
              )}

              {/* Email */}
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: "block", fontSize: 10, color: "rgba(140,150,165,0.8)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>Email</label>
                <input data-testid="input-email" type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com" required
                  style={{ width: "100%", padding: "10px 12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, color: "#e8eaf0", fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", boxSizing: "border-box" }}
                  onFocus={e => (e.target.style.borderColor = "rgba(212,169,58,0.5)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(255,255,255,0.1)")} />
              </div>

              {/* Reset code */}
              {tab === "reset" && (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: "block", fontSize: 10, color: "rgba(140,150,165,0.8)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>Reset Code</label>
                  <input data-testid="input-reset-token" type="text" value={resetToken} onChange={e => setResetToken(e.target.value)}
                    placeholder="Paste code from email" required
                    style={{ width: "100%", padding: "10px 12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, color: "#e8eaf0", fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", boxSizing: "border-box" }}
                  />
                </div>
              )}

              {/* Password */}
              {(tab === "login" || tab === "register" || tab === "reset") && (
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: "block", fontSize: 10, color: "rgba(140,150,165,0.8)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>
                  {tab === "reset" ? "New Password" : "Password"}
                </label>
                <input data-testid="input-password" type="password" value={password} onChange={e => setPassword(e.target.value)}
                  placeholder={tab === "register" || tab === "reset" ? "Min. 8 characters" : "••••••••"}
                  required
                  style={{ width: "100%", padding: "10px 12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, color: "#e8eaf0", fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", boxSizing: "border-box" }}
                  onFocus={e => (e.target.style.borderColor = "rgba(212,169,58,0.5)")}
                  onBlur={e => (e.target.style.borderColor = "rgba(255,255,255,0.1)")} />
              </div>
              )}

              {tab === "login" && (
                <div style={{ textAlign: "right", marginBottom: 12 }}>
                  <button type="button" onClick={() => switchTab("forgot")} style={{ background: "none", border: "none", color: "rgba(212,169,58,0.85)", fontSize: 12, cursor: "pointer", fontWeight: 600 }}>
                    Forgot password?
                  </button>
                </div>
              )}

              {/* Confirm password (register / reset) */}
              {(tab === "register" || tab === "reset") && (
                <div style={{ marginBottom: 12 }}>
                  <label style={{ display: "block", fontSize: 10, color: "rgba(140,150,165,0.8)", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 5 }}>Confirm Password</label>
                  <input data-testid="input-confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)}
                    placeholder="Repeat password" required
                    style={{ width: "100%", padding: "10px 12px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 6, color: "#e8eaf0", fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", boxSizing: "border-box" }}
                    onFocus={e => (e.target.style.borderColor = "rgba(212,169,58,0.5)")}
                    onBlur={e => (e.target.style.borderColor = "rgba(255,255,255,0.1)")} />
                </div>
              )}

              <button data-testid="btn-login-submit" type="submit" disabled={loading} style={{
                width: "100%", marginTop: 16, padding: "12px", borderRadius: 8,
                background: loading ? "rgba(212,169,58,0.4)" : "linear-gradient(135deg, #d4a93a, #b8860b)",
                border: "none", color: "#0a0d14", fontSize: 13,
                fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, letterSpacing: "0.1em",
                textTransform: "uppercase", cursor: loading ? "wait" : "pointer",
                boxShadow: "0 0 20px rgba(212,169,58,0.25)", transition: "all 0.2s",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
              }}>
                {loading ? (
                  <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: "spin 1s linear infinite" }}>
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                  </svg>
                  WORKING...</>
                ) : (
                  tab === "login" ? "LOG IN TO COCKPIT"
                  : tab === "register" ? "CREATE ACCOUNT"
                  : tab === "forgot" ? "SEND RESET LINK"
                  : "UPDATE PASSWORD"
                )}
              </button>
            </form>
          </div>

          <p style={{ textAlign: "center", marginTop: 16, fontSize: 12, color: "rgba(140,150,165,0.5)" }}>
            {tab === "login" && (
              <>Don't have an account?{" "}
                <span onClick={() => switchTab("register")} style={{ color: "rgba(212,169,58,0.8)", cursor: "pointer", fontWeight: 600 }}>Create one free</span>
              </>
            )}
            {tab === "register" && (
              <>Already have an account?{" "}
                <span onClick={() => switchTab("login")} style={{ color: "rgba(212,169,58,0.8)", cursor: "pointer", fontWeight: 600 }}>Log in</span>
              </>
            )}
            {(tab === "forgot" || tab === "reset") && (
              <span onClick={() => switchTab("login")} style={{ color: "rgba(212,169,58,0.8)", cursor: "pointer", fontWeight: 600 }}>← Back to log in</span>
            )}
          </p>

          <MaintenanceDisclaimer compact style={{ marginTop: 14 }} />
        </div>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        input:-webkit-autofill { -webkit-box-shadow: 0 0 0px 1000px rgba(12,15,26,0.95) inset !important; -webkit-text-fill-color: #e8eaf0 !important; }
      `}</style>
    </div>
  );
}
