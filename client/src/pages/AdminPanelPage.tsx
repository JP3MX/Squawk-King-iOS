import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/queryClient";
import { DS } from "@/lib/ds";

interface AdminUser {
  id: number;
  email: string;
  name: string;
  plan: string;
  role: string;
  accessStatus: string;
  subscriptionStatus?: string | null;
  createdAt: string;
}

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  proUsers: number;
  enterpriseUsers: number;
}

export default function AdminPanelPage() {
  const { user, logout, isLoading } = useAuth();
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: stats } = useQuery<AdminStats>({ queryKey: ["/api/admin/stats"], enabled: user?.role === "admin" });
  const { data: users = [] } = useQuery<AdminUser[]>({ queryKey: ["/api/admin/users"], enabled: user?.role === "admin" });

  const updateUser = useMutation({
    mutationFn: async ({ id, plan, accessStatus }: { id: number; plan?: string; accessStatus?: string }) => {
      const res = await apiRequest("PATCH", `/api/admin/users/${id}`, { plan, accessStatus });
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/admin/users"] }),
  });

  if (!isLoading && user?.role !== "admin") {
    navigate("/admin");
    return null;
  }

  return (
    <div style={{ minHeight: "100dvh", background: DS.bg, color: DS.text, fontFamily: DS.fontUI, padding: "24px 20px 40px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 12 }}>
          <div>
            <div style={{ fontFamily: DS.fontMono, fontSize: 11, letterSpacing: "0.18em", color: DS.electric }}>SQUAWK KING IA · ADMIN</div>
            <h1 style={{ fontFamily: DS.fontDisplay, fontSize: 28, margin: "6px 0 0" }}>User & Access Control</h1>
            <p style={{ fontSize: 13, color: DS.textMuted, marginTop: 6 }}>Signed in as {user?.email}</p>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => navigate("/dashboard")} style={ghostBtn}>Open App</button>
            <button onClick={async () => { await logout(); navigate("/admin"); }} style={ghostBtn}>Logout</button>
          </div>
        </div>

        {stats && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12, marginBottom: 28 }}>
            {[
              ["Total Users", stats.totalUsers],
              ["Active", stats.activeUsers],
              ["Suspended", stats.suspendedUsers],
              ["Pro", stats.proUsers],
              ["Enterprise", stats.enterpriseUsers],
            ].map(([label, val]) => (
              <div key={label as string} style={{ background: DS.navyMid, border: `1px solid ${DS.border}`, borderRadius: 10, padding: "14px 16px" }}>
                <div style={{ fontSize: 11, color: DS.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{label}</div>
                <div style={{ fontFamily: DS.fontDisplay, fontSize: 26, fontWeight: 700, color: DS.electric, marginTop: 4 }}>{val}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ background: DS.navyMid, border: `1px solid ${DS.border}`, borderRadius: 12, overflow: "hidden" }}>
          <div style={{ padding: "16px 18px", borderBottom: `1px solid ${DS.border}`, fontFamily: DS.fontDisplay, fontSize: 16, fontWeight: 700 }}>
            Subscribers & Users
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: DS.navy, color: DS.textMuted, textAlign: "left" }}>
                  {["User", "Plan", "Access", "Stripe", "Actions"].map(h => (
                    <th key={h} style={{ padding: "12px 14px", fontWeight: 600, fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ borderTop: `1px solid ${DS.border}` }}>
                    <td style={{ padding: "12px 14px" }}>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div style={{ fontSize: 11, color: DS.textMuted }}>{u.email}</div>
                      {u.role === "admin" && <span style={{ fontSize: 10, color: DS.electric }}>ADMIN</span>}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      {u.role === "admin" ? (
                        <span style={{ color: DS.electric }}>enterprise (full)</span>
                      ) : (
                        <select
                          value={u.plan}
                          onChange={e => updateUser.mutate({ id: u.id, plan: e.target.value })}
                          style={selectStyle}
                        >
                          <option value="free">free</option>
                          <option value="pro">pro</option>
                          <option value="enterprise">enterprise</option>
                        </select>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px" }}>
                      {u.role === "admin" ? (
                        <span style={{ color: DS.green }}>active</span>
                      ) : (
                        <select
                          value={u.accessStatus ?? "active"}
                          onChange={e => updateUser.mutate({ id: u.id, accessStatus: e.target.value })}
                          style={selectStyle}
                        >
                          <option value="active">active</option>
                          <option value="suspended">suspended</option>
                        </select>
                      )}
                    </td>
                    <td style={{ padding: "12px 14px", color: DS.textMuted }}>{u.subscriptionStatus ?? "—"}</td>
                    <td style={{ padding: "12px 14px" }}>
                      {u.role !== "admin" && u.accessStatus !== "suspended" && (
                        <button onClick={() => updateUser.mutate({ id: u.id, accessStatus: "suspended" })} style={dangerBtn}>
                          Suspend
                        </button>
                      )}
                      {u.role !== "admin" && u.accessStatus === "suspended" && (
                        <button onClick={() => updateUser.mutate({ id: u.id, accessStatus: "active" })} style={okBtn}>
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p style={{ fontSize: 12, color: DS.textMuted, marginTop: 20, lineHeight: 1.5 }}>
          Admins have all features unlocked. Suspending a user blocks login and API access immediately.
          Plan changes apply without Stripe until billing is connected.
        </p>
      </div>
    </div>
  );
}

const selectStyle: React.CSSProperties = {
  background: DS.navy, border: `1px solid ${DS.border}`, borderRadius: 6, color: DS.text, padding: "6px 8px", fontSize: 12,
};
const ghostBtn: React.CSSProperties = {
  padding: "10px 16px", borderRadius: 8, border: `1px solid ${DS.border}`, background: "transparent", color: DS.text, cursor: "pointer", fontSize: 13,
};
const dangerBtn: React.CSSProperties = {
  padding: "6px 12px", borderRadius: 6, border: `1px solid ${DS.red}`, background: DS.redDim, color: DS.red, cursor: "pointer", fontSize: 12,
};
const okBtn: React.CSSProperties = {
  padding: "6px 12px", borderRadius: 6, border: `1px solid ${DS.green}`, background: "rgba(34,197,94,0.1)", color: DS.green, cursor: "pointer", fontSize: 12,
};