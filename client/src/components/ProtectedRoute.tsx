import { useAuth } from "@/context/AuthContext";
import { useLocation } from "wouter";
import { useEffect } from "react";

export default function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!isLoading && !user) navigate("/");
  }, [user, isLoading, navigate]);

  if (isLoading) {
    return (
      <div style={{
        position: "fixed", inset: 0, background: "#000810",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexDirection: "column", gap: 16,
      }}>
        <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
          <circle cx="20" cy="20" r="18" stroke="rgba(240,180,41,0.2)" strokeWidth="3"/>
          <path d="M20 2 A18 18 0 0 1 38 20" stroke="#f0b429" strokeWidth="3" strokeLinecap="round">
            <animateTransform attributeName="transform" type="rotate" values="0 20 20;360 20 20" dur="0.9s" repeatCount="indefinite"/>
          </path>
        </svg>
        <div style={{ fontFamily: "var(--font-display)", fontSize: 11, letterSpacing: "0.1em", color: "rgba(255,255,255,0.3)" }}>
          SQUAWK KING IA
        </div>
      </div>
    );
  }

  if (!user) return null;
  return <Component />;
}
