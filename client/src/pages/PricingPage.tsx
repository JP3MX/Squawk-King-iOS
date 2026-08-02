/**
 * PricingPage — Squawk King IA
 * Full Stripe checkout integration: $29 Pro · $99 Enterprise
 * Handles: checkout redirect, success/cancel URL params, portal management,
 *          billing toggle (monthly/annual), subscription status display.
 */

import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Check, Lock, Zap, Shield, Plane, Star, ChevronLeft, ArrowRight,
  CreditCard, ExternalLink, CheckCircle, AlertTriangle, RefreshCw, Crown
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/context/AuthContext";
import logoHD from "@assets/jp3_logo_hd.png"; 

// ── Stripe live flag — set VITE_STRIPE_LIVE=true in .env when keys are added ──
const STRIPE_IS_LIVE = import.meta.env.VITE_STRIPE_LIVE === "true";

// ── Plan definitions ──────────────────────────────────────────────────────────
const PLANS = [
  {
    id: "free", name: "Free Pilot", tier: "STARTER",
    price: { monthly: 0, annual: 0 },
    desc: "Get started with basic aircraft diagnostics — no card required.",
    btnLabel: "Start Free",
    color: "rgba(255,255,255,0.15)",
    accent: "rgba(255,255,255,0.35)",
    features: [
      "1 aircraft profile",
      "Basic airframe & engine checklist",
      "Flight session log (10 sessions)",
      "PDF export — 2/month",
      "Community support",
    ],
    locked: [
      "AI diagnostic inference",
      "Unlimited aircraft profiles",
      "FAA AD compliance tracking",
      "Priority email support",
      "Real-time system alerts",
    ],
  },
  {
    id: "pro", name: "Pro Mechanic", tier: "PROFESSIONAL",
    price: { monthly: 29, annual: 19 },
    desc: "The full toolkit for working A&P mechanics and serious pilots.",
    featured: true,
    trial: "7-day free trial",
    btnLabel: "Start 7-Day Free Trial",
    color: "rgba(240,180,41,0.5)",
    accent: "#f0b429",
    features: [
      "Unlimited aircraft profiles",
      "All 8 diagnostic system modules",
      "AI-assisted troubleshooting",
      "FAA AD compliance tracking",
      "Unlimited flight session logs",
      "Unlimited FAA-format PDF export",
      "Priority email support",
      "Real-time system alerts",
    ],
    locked: [],
  },
  {
    id: "enterprise", name: "Fleet Enterprise", tier: "ENTERPRISE",
    price: { monthly: 99, annual: 79 },
    desc: "For flight schools, FBOs, and fleet operators managing multiple aircraft.",
    btnLabel: "Subscribe — $99/mo",
    color: "rgba(59,130,246,0.4)",
    accent: "#60a5fa",
    features: [
      "Everything in Pro, plus:",
      "Up to 50 aircraft profiles",
      "Multi-user team access",
      "White-label branding options",
      "REST API access for integrations",
      "Dedicated account manager",
      "Custom compliance reporting",
      "On-site onboarding available",
    ],
    locked: [],
  },
];

const WHY = [
  { icon: Plane,  color: "#f0b429", title: "Built by an A&P",       desc: "Every checklist, spec, and workflow comes from real FAA-certified maintenance experience — not theory." },
  { icon: Shield, color: "#60a5fa", title: "FAA-Compliant Output",  desc: "Export logs in formats accepted for airworthiness records. No reformatting needed before your IA signs off." },
  { icon: Zap,    color: "#22c55e", title: "Passive Income Ready",  desc: "Refer fellow mechanics or flight schools. Earn a recurring commission on every subscription they convert." },
  { icon: Star,   color: "#f0b429", title: "Lifetime Updates",       desc: "All future features, new aircraft types, and regulatory updates — included at no extra charge, forever." },
];

const FAQS = [
  { q: "Can I cancel anytime?",              a: "Yes — cancel in one click from your billing portal. You keep full access until the end of your paid period. No fees." },
  { q: "What payment methods do you accept?", a: "All major credit/debit cards (Visa, MC, Amex, Discover) via Stripe. Annual enterprise plans can also pay via ACH bank transfer." },
  { q: "Is the data FAA-compliant?",         a: "Yes. All maintenance logs follow FAA 8710-4 standards. Export-ready PDFs meet airworthiness documentation requirements accepted by DARs and IAs." },
  { q: "Can I use it on multiple devices?",  a: "Pro and Enterprise plans work on unlimited devices — desktop, tablet, and mobile. One login, all your aircraft, everywhere." },
  { q: "How does the 7-day trial work?",     a: "Pro starts with a full 7-day free trial. No charge until day 8. Cancel before then and you'll never be billed — guaranteed." },
  { q: "Do you offer refunds?",              a: "7-day money-back guarantee on Pro plans, no questions asked. Enterprise billing is discussed case-by-case with your account manager." },
];

// ── Stripe not configured notice ──────────────────────────────────────────────
function StripeSetupBanner({ plan }: { plan: string }) {
  return (
    <div style={{
      margin: "14px 0 0", padding: "14px 16px", borderRadius: 8,
      background: "rgba(245,158,11,0.08)", border: "1px solid rgba(245,158,11,0.25)",
      display: "flex", gap: 10, alignItems: "flex-start",
    }}>
      <AlertTriangle size={14} style={{ color: "#f59e0b", flexShrink: 0, marginTop: 1 }}/>
      <div>
        <div style={{ fontSize: 11, fontFamily: "var(--font-display)", fontWeight: 700, color: "#f59e0b", marginBottom: 4 }}>
          Stripe Not Yet Configured
        </div>
        <div style={{ fontSize: 11, color: "rgba(255,255,255,0.55)", lineHeight: 1.5 }}>
          Add <code style={{ background: "rgba(255,255,255,0.07)", padding: "1px 5px", borderRadius: 3 }}>STRIPE_SECRET_KEY</code> and{" "}
          <code style={{ background: "rgba(255,255,255,0.07)", padding: "1px 5px", borderRadius: 3 }}>STRIPE_PRICE_{plan.toUpperCase()}_MONTHLY</code>{" "}
          to your environment variables to activate live payments.
        </div>
      </div>
    </div>
  );
}

export default function PricingPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const userEmail = user?.email ?? "demo@jp3aviation.com";
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [stripeError, setStripeError] = useState<{ plan: string } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const { toast } = useToast();

  // ── Parse ?success=1 or ?canceled=1 from Stripe redirect ─────────────────
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.split("?")[1] ?? "");
    if (params.get("success") === "1") {
      setSuccessMsg("Payment successful! Your subscription is now active. Welcome to Squawk King IA Pro.");
      window.history.replaceState({}, "", window.location.pathname);
    } else if (params.get("canceled") === "1") {
      toast({ title: "Checkout Canceled", description: "No charge was made. You can upgrade anytime." });
    }
  }, []);

  // ── Subscription status ───────────────────────────────────────────────────
  const { data: subStatus, refetch: refetchSub } = useQuery({
    queryKey: ["/api/subscription/status", userEmail],
    queryFn: () => apiRequest("GET", `/api/subscription/status?email=${encodeURIComponent(userEmail)}`).then(r => r.json()),
    staleTime: 30_000,
  });

  const isActive = subStatus?.status === "active";
  const currentPlan = subStatus?.plan ?? "free";

  // ── Checkout mutation ─────────────────────────────────────────────────────
  const checkoutMutation = useMutation({
    mutationFn: async ({ plan, billing }: { plan: string; billing: string }) => {
      const r = await apiRequest("POST", "/api/stripe/create-checkout", {
        email: userEmail,
        plan,
        billing,
      });
      return r.json();
    },
    onSuccess: (data, vars) => {
      if (data.error === "stripe_not_configured" || data.error === "price_not_configured") {
        setStripeError({ plan: vars.plan });
        toast({
          title: "Setup Required",
          description: "Add your Stripe API keys to enable live payments.",
          variant: "destructive",
        });
        return;
      }
      if (data.url) {
        // Redirect to Stripe Checkout
        window.location.href = data.url;
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Could not start checkout. Please try again.", variant: "destructive" });
    },
  });

  // ── Portal mutation ───────────────────────────────────────────────────────
  const portalMutation = useMutation({
    mutationFn: async () => {
      const r = await apiRequest("POST", "/api/stripe/create-portal", { email: userEmail });
      return r.json();
    },
    onSuccess: (data) => {
      if (data.url) window.location.href = data.url;
    },
    onError: () => {
      toast({ title: "Error", description: "Could not open billing portal.", variant: "destructive" });
    },
  });

  function handleSubscribe(planId: string) {
    if (planId === "free") { navigate("/dashboard"); return; }
    setStripeError(null);
    checkoutMutation.mutate({ plan: planId, billing });
  }

  const isPending = checkoutMutation.isPending;

  return (
    <div style={{ minHeight: "100vh", background: "#080c14", color: "white", overflowY: "auto", position: "relative" }}>

      {/* Background gradient */}
      <div style={{ position: "fixed", inset: 0, background: "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(240,180,41,0.06) 0%, transparent 55%)", pointerEvents: "none", zIndex: 0 }}/>
      <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 1, background: "linear-gradient(90deg, transparent, rgba(240,180,41,0.5), transparent)", zIndex: 2 }}/>

      <div style={{ position: "relative", zIndex: 1 }}>

        {/* ── Navbar ── */}
        <nav style={{
          height: 58, display: "flex", alignItems: "center", justifyContent: "space-between",
          padding: "0 28px", borderBottom: "1px solid rgba(255,255,255,0.06)",
          background: "rgba(8,12,20,0.85)", backdropFilter: "blur(14px)",
          position: "sticky", top: 0, zIndex: 10,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => navigate("/home")}>
            <img src={logoHD} alt="Squawk King IA" style={{ height: 30, mixBlendMode: "screen" }}/>
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 13, letterSpacing: "0.1em", lineHeight: 1.1 }}>SQUAWK KING IA</div>
              <div style={{ fontSize: 8, color: "rgba(240,180,41,0.7)", letterSpacing: "0.14em", fontFamily: "var(--font-display)" }}>AVIATION INTELLIGENCE</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            {isActive && (
              <button
                onClick={() => portalMutation.mutate()}
                disabled={portalMutation.isPending}
                style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 6, background: "rgba(240,180,41,0.08)", border: "1px solid rgba(240,180,41,0.25)", color: "#f0b429", fontSize: 11, fontFamily: "var(--font-display)", cursor: "pointer" }}
              >
                <CreditCard size={12}/>
                {portalMutation.isPending ? "Opening..." : "Manage Billing"}
                <ExternalLink size={10}/>
              </button>
            )}
            <button onClick={() => navigate("/dashboard")} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.45)", cursor: "pointer", fontSize: 12, display: "flex", alignItems: "center", gap: 4, fontFamily: "var(--font-display)" }}>
              <ChevronLeft size={13}/> Dashboard
            </button>
          </div>
        </nav>

        {/* ── Success Banner ── */}
        {successMsg && (
          <div style={{
            margin: "16px auto", maxWidth: 700, padding: "14px 20px", borderRadius: 10,
            background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.3)",
            display: "flex", alignItems: "center", gap: 12,
          }}>
            <CheckCircle size={18} style={{ color: "#22c55e", flexShrink: 0 }}/>
            <div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, color: "#22c55e", marginBottom: 3 }}>Subscription Activated</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", lineHeight: 1.5 }}>{successMsg}</div>
            </div>
            <button onClick={() => setSuccessMsg(null)} style={{ marginLeft: "auto", background: "none", border: "none", color: "rgba(255,255,255,0.3)", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>×</button>
          </div>
        )}

        {/* ── Dev Preview Banner — shows until VITE_STRIPE_LIVE=true ── */}
        {!STRIPE_IS_LIVE && (
          <div style={{
            margin: "16px 24px 0", padding: "12px 18px", borderRadius: 8,
            background: "rgba(245,158,11,0.07)", border: "1px solid rgba(245,158,11,0.22)",
            display: "flex", gap: 10, alignItems: "center",
          }}>
            <AlertTriangle size={14} style={{ color: "#f59e0b", flexShrink: 0 }}/>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.65)", lineHeight: 1.5 }}>
              <strong style={{ color: "#f59e0b", fontFamily: "var(--font-display)", letterSpacing: "0.05em" }}>Subscription checkout is not live yet</strong>
              {" — contact us to subscribe. Payments will activate once Stripe keys are configured in the environment."
            }
            </div>
          </div>
        )}

        {/* ── Current Plan Badge ── */}
        {isActive && (
          <div style={{ textAlign: "center", padding: "16px 0 0" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 18px", borderRadius: 20, background: "rgba(240,180,41,0.1)", border: "1px solid rgba(240,180,41,0.3)" }}>
              <Crown size={13} style={{ color: "#f0b429" }}/>
              <span style={{ fontSize: 11, color: "#f0b429", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.1em" }}>
                ACTIVE PLAN: {currentPlan.toUpperCase()}
              </span>
            </div>
          </div>
        )}

        <div style={{ maxWidth: 1160, margin: "0 auto", padding: "52px 24px 80px" }}>

          {/* ── Hero Header ── */}
          <div style={{ textAlign: "center", marginBottom: 52 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 7, padding: "4px 14px", borderRadius: 20, background: "rgba(240,180,41,0.08)", border: "1px solid rgba(240,180,41,0.22)", marginBottom: 20 }}>
              <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#f0b429", animation: "pulse 2s infinite" }}/>
              <span style={{ fontSize: 10, color: "#f0b429", fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase" }}>Transparent Pricing · No Surprises · Cancel Anytime</span>
            </div>

            <h1 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(2rem, 5vw, 3.4rem)", letterSpacing: "0.02em", marginBottom: 16, lineHeight: 1.1 }}>
              Turn Your A&P License<br/>
              <span style={{ color: "#f0b429" }}>Into Passive Income</span>
            </h1>
            <p style={{ fontSize: 15, color: "rgba(255,255,255,0.45)", maxWidth: 520, margin: "0 auto 32px", lineHeight: 1.7 }}>
              Squawk King IA is the only aviation maintenance platform built by an FAA-certified A&P mechanic — for mechanics, pilots, and fleet operators.
            </p>

            {/* Billing toggle */}
            <div style={{ display: "inline-flex", alignItems: "center", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 9, padding: 3, gap: 2 }}>
              {(["monthly", "annual"] as const).map(b => (
                <button key={b} data-testid={`billing-${b}`} onClick={() => setBilling(b)} style={{
                  padding: "8px 22px", borderRadius: 7, fontSize: 12, fontFamily: "var(--font-display)", fontWeight: 600,
                  background: billing === b ? "rgba(240,180,41,0.12)" : "none",
                  border: billing === b ? "1px solid rgba(240,180,41,0.3)" : "1px solid transparent",
                  color: billing === b ? "#f0b429" : "rgba(255,255,255,0.4)",
                  cursor: "pointer", transition: "all 0.2s", display: "flex", alignItems: "center", gap: 7,
                }}>
                  {b === "monthly" ? "Monthly" : <>Annual <span style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", fontSize: 9, padding: "1px 7px", borderRadius: 3, fontWeight: 700 }}>SAVE 35%</span></>}
                </button>
              ))}
            </div>
          </div>

          {/* ── Pricing Cards ── */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))", gap: 20, marginBottom: 72, alignItems: "start" }}>
            {PLANS.map((plan, idx) => {
              const isCurrentPlan = currentPlan === plan.id && isActive;
              const isLoadingThis = isPending && checkoutMutation.variables?.plan === plan.id;

              return (
                <div key={plan.id} data-testid={`plan-card-${plan.id}`}
                  style={{
                    borderRadius: 14, padding: "28px 24px",
                    background: plan.featured
                      ? "linear-gradient(160deg, rgba(22,20,10,0.95) 0%, rgba(14,12,6,0.98) 100%)"
                      : "rgba(14,18,28,0.85)",
                    border: `1px solid ${plan.color}`,
                    boxShadow: plan.featured
                      ? `0 0 60px rgba(240,180,41,0.08), 0 20px 60px rgba(0,0,0,0.5)`
                      : "0 10px 30px rgba(0,0,0,0.3)",
                    transform: plan.featured ? "scale(1.03)" : "scale(1)",
                    position: "relative",
                    animation: `fadeUp 0.5s ease ${idx * 0.08}s both`,
                  }}
                >
                  {/* Most Popular badge */}
                  {plan.featured && (
                    <div style={{
                      position: "absolute", top: -13, left: "50%", transform: "translateX(-50%)",
                      background: "linear-gradient(135deg, #c8900a, #f0b429)",
                      color: "#0d1117", padding: "4px 20px", borderRadius: 12,
                      fontSize: 9, fontFamily: "var(--font-display)", fontWeight: 800, letterSpacing: "0.12em",
                      whiteSpace: "nowrap", boxShadow: "0 4px 16px rgba(240,180,41,0.4)",
                    }}>★ MOST POPULAR</div>
                  )}

                  {/* Current plan indicator */}
                  {isCurrentPlan && (
                    <div style={{ position: "absolute", top: 12, right: 14, display: "flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 10, background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.25)" }}>
                      <CheckCircle size={10} style={{ color: "#22c55e" }}/>
                      <span style={{ fontSize: 9, color: "#22c55e", fontFamily: "var(--font-display)", fontWeight: 700 }}>ACTIVE</span>
                    </div>
                  )}

                  {/* Top accent line */}
                  {plan.featured && (
                    <div style={{ position: "absolute", top: 0, left: "10%", right: "10%", height: 1, background: "linear-gradient(90deg, transparent, rgba(240,180,41,0.7), transparent)" }}/>
                  )}

                  <div style={{ fontSize: 9, color: plan.accent, fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.15em", marginBottom: 10 }}>{plan.tier}</div>
                  <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 21, letterSpacing: "0.03em", marginBottom: 6 }}>{plan.name}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.4)", marginBottom: 22, lineHeight: 1.55 }}>{plan.desc}</div>

                  {/* Price */}
                  <div style={{ marginBottom: 4 }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                      <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 44, color: plan.featured ? "#f0b429" : plan.id === "enterprise" ? "#60a5fa" : "white", lineHeight: 1 }}>
                        ${billing === "annual" ? plan.price.annual : plan.price.monthly}
                      </span>
                      <span style={{ fontSize: 13, color: "rgba(255,255,255,0.35)" }}>{plan.price.monthly === 0 ? "/ forever" : "/ month"}</span>
                    </div>
                    {billing === "annual" && plan.price.monthly > 0 && (
                      <div style={{ fontSize: 11, color: "#22c55e", marginTop: 4 }}>
                        Saves ${(plan.price.monthly - plan.price.annual) * 12}/year billed annually
                      </div>
                    )}
                    {plan.trial && plan.id !== "free" && billing === "monthly" && (
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 4 }}>
                        then ${plan.price.monthly}/mo — {plan.trial}
                      </div>
                    )}
                  </div>

                  <div style={{ height: 1, background: `linear-gradient(90deg, transparent, ${plan.color}, transparent)`, margin: "18px 0" }}/>

                  {/* CTA Button */}
                  {isCurrentPlan ? (
                    <button
                      onClick={() => portalMutation.mutate()}
                      disabled={portalMutation.isPending}
                      style={{
                        width: "100%", padding: "12px", borderRadius: 8, fontSize: 12,
                        fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.06em",
                        cursor: "pointer", marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
                        background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", color: "#22c55e",
                      }}
                    >
                      <CreditCard size={13}/>
                      {portalMutation.isPending ? "Opening Portal..." : "Manage Billing"}
                      <ExternalLink size={11}/>
                    </button>
                  ) : (
                    <button
                      data-testid={`btn-subscribe-${plan.id}`}
                      onClick={() => handleSubscribe(plan.id)}
                      disabled={isLoadingThis || (!STRIPE_IS_LIVE && plan.id !== "free")}
                      className={plan.featured ? "btn-gold" : ""}
                      style={{
                        width: "100%", padding: "12px", borderRadius: 8, fontSize: 12,
                        fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.06em",
                        cursor: (isLoadingThis || (!STRIPE_IS_LIVE && plan.id !== "free")) ? "not-allowed" : "pointer",
                        opacity: (!STRIPE_IS_LIVE && plan.id !== "free") ? 0.45 : 1,
                        marginBottom: 20, display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
                        ...(plan.featured ? {} : plan.id === "enterprise" ? {
                          background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.35)", color: "#60a5fa",
                        } : {
                          background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.65)",
                        }),
                      }}
                    >
                      {isLoadingThis
                        ? <><RefreshCw size={12} style={{ animation: "spin 1s linear infinite" }}/> Redirecting to Stripe...</>
                        : (!STRIPE_IS_LIVE && plan.id !== "free")
                          ? <>Not Available Yet</>
                          : <><ArrowRight size={12}/> {plan.btnLabel}</>
                      }
                    </button>
                  )}

                  {/* Stripe not configured notice */}
                  {stripeError?.plan === plan.id && <StripeSetupBanner plan={plan.id}/>}

                  {/* Feature list */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: stripeError?.plan === plan.id ? 14 : 0 }}>
                    {plan.features.map(f => (
                      <div key={f} style={{ display: "flex", gap: 9, fontSize: 12.5, alignItems: "flex-start" }}>
                        <Check size={13} style={{ color: plan.featured ? "#f0b429" : "#22c55e", flexShrink: 0, marginTop: 2 }}/>
                        <span style={{ color: "rgba(255,255,255,0.8)", lineHeight: 1.4 }}>{f}</span>
                      </div>
                    ))}
                    {plan.locked.map(f => (
                      <div key={f} style={{ display: "flex", gap: 9, fontSize: 12.5, opacity: 0.32, alignItems: "flex-start" }}>
                        <Lock size={11} style={{ color: "rgba(255,255,255,0.3)", flexShrink: 0, marginTop: 3 }}/>
                        <span style={{ color: "rgba(255,255,255,0.5)", lineHeight: 1.4 }}>{f}</span>
                      </div>
                    ))}
                  </div>

                  {/* Stripe trust badge on paid plans */}
                  {plan.id !== "free" && (
                    <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", gap: 7 }}>
                      <CreditCard size={12} style={{ color: "rgba(255,255,255,0.2)" }}/>
                      <span style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", fontFamily: "var(--font-display)" }}>Secured by Stripe · 256-bit encryption</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ── Squawk King IA Branded CTA Strip ── */}
          <div style={{
            borderRadius: 16, marginBottom: 64, overflow: "hidden",
            border: "1px solid rgba(240,180,41,0.2)",
            background: "linear-gradient(135deg, rgba(16,12,4,0.97) 0%, rgba(8,12,20,0.97) 100%)",
            position: "relative",
          }}>
            {/* Animated top highlight */}
            <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: "linear-gradient(90deg, transparent 0%, #f0b429 50%, transparent 100%)" }}/>

            <div style={{ padding: "44px 40px", display: "grid", gridTemplateColumns: "1fr auto", gap: 32, alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 10, color: "#f0b429", fontFamily: "var(--font-display)", fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: 12 }}>
                  Squawk King IA — Start Converting Users Today
                </div>
                <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.5rem, 3vw, 2.2rem)", marginBottom: 12, lineHeight: 1.15 }}>
                  Your Maintenance Platform.<br/>
                  <span style={{ color: "#f0b429" }}>Your Passive Income Engine.</span>
                </h2>
                <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", lineHeight: 1.65, maxWidth: 480, marginBottom: 0 }}>
                  Every A&P mechanic in your network is a potential subscriber. Share your referral link and earn a recurring commission — while giving them the best maintenance tool in aviation.
                </p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 200 }}>
                <button
                  data-testid="btn-cta-pro"
                  onClick={() => handleSubscribe("pro")}
                  disabled={isPending || !STRIPE_IS_LIVE}
                  className="btn-gold"
                  style={{ padding: "13px 28px", borderRadius: 8, fontSize: 13, justifyContent: "center", whiteSpace: "nowrap", opacity: !STRIPE_IS_LIVE ? 0.45 : 1, cursor: !STRIPE_IS_LIVE ? "not-allowed" : "pointer" }}
                >
                  {isPending && checkoutMutation.variables?.plan === "pro"
                    ? <><RefreshCw size={13} style={{ animation: "spin 1s linear infinite" }}/> Redirecting...</>
                    : !STRIPE_IS_LIVE ? <>Not Available Yet</>
                    : <><Zap size={13}/> Start Pro — $29/mo</>
                  }
                </button>
                <button
                  data-testid="btn-cta-enterprise"
                  onClick={() => handleSubscribe("enterprise")}
                  disabled={isPending || !STRIPE_IS_LIVE}
                  style={{
                    padding: "13px 28px", borderRadius: 8, fontSize: 13,
                    background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.3)",
                    color: "#60a5fa", cursor: !STRIPE_IS_LIVE ? "not-allowed" : "pointer", fontFamily: "var(--font-display)",
                    fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 7,
                    whiteSpace: "nowrap", opacity: !STRIPE_IS_LIVE ? 0.45 : 1,
                  }}
                >
                  <Shield size={13}/> {!STRIPE_IS_LIVE ? "Not Available Yet" : "Enterprise — $99/mo"}
                </button>
                <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", textAlign: "center", fontFamily: "var(--font-display)" }}>
                  No setup fees · Cancel anytime
                </div>
              </div>
            </div>
          </div>

          {/* ── Why Squawk King IA ── */}
          <div style={{
            borderRadius: 14, border: "1px solid rgba(240,180,41,0.15)",
            background: "rgba(14,18,28,0.7)", padding: "36px 36px 32px", marginBottom: 60,
          }}>
            <div style={{ textAlign: "center", marginBottom: 32 }}>
              <div style={{ fontSize: 9, color: "#f0b429", fontFamily: "var(--font-display)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 10 }}>The Squawk King Difference</div>
              <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.4rem, 3vw, 2rem)" }}>Why Aviation Pros Choose Squawk King IA</h2>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 26 }}>
              {WHY.map(w => (
                <div key={w.title} style={{ display: "flex", gap: 14 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 10, background: "rgba(240,180,41,0.07)", border: "1px solid rgba(240,180,41,0.14)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <w.icon size={19} style={{ color: w.color }}/>
                  </div>
                  <div>
                    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 14, letterSpacing: "0.04em", marginBottom: 6 }}>{w.title}</div>
                    <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", lineHeight: 1.65 }}>{w.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── FAQ ── */}
          <div style={{ maxWidth: 740, margin: "0 auto 64px" }}>
            <div style={{ textAlign: "center", marginBottom: 30 }}>
              <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.4rem, 3vw, 2rem)" }}>Common Questions</h2>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {FAQS.map((faq, i) => (
                <div key={faq.q}
                  style={{ borderRadius: 9, border: "1px solid rgba(255,255,255,0.07)", background: "rgba(14,18,28,0.7)", cursor: "pointer", overflow: "hidden" }}
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <div style={{ padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 13, color: "rgba(255,255,255,0.85)" }}>{faq.q}</span>
                    <span style={{ color: "#f0b429", fontSize: 18, transition: "transform 0.2s", transform: openFaq === i ? "rotate(45deg)" : "none", display: "inline-block", flexShrink: 0, marginLeft: 12 }}>+</span>
                  </div>
                  {openFaq === i && (
                    <div style={{ padding: "0 18px 16px", fontSize: 13, color: "rgba(255,255,255,0.45)", lineHeight: 1.7 }}>{faq.a}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ── Final bottom CTA ── */}
          <div style={{ textAlign: "center", padding: "52px 24px", borderRadius: 16, border: "1px solid rgba(240,180,41,0.12)", background: "linear-gradient(145deg, rgba(240,180,41,0.04), rgba(14,18,28,0.8))" }}>
            <div style={{ fontSize: 9, color: "#f0b429", fontFamily: "var(--font-display)", letterSpacing: "0.18em", textTransform: "uppercase", marginBottom: 14 }}>Ready to Monetize Your Expertise?</div>
            <h2 style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: "clamp(1.8rem, 4vw, 2.8rem)", marginBottom: 14 }}>Fly Smarter. Earn Passively.</h2>
            <p style={{ fontSize: 14, color: "rgba(255,255,255,0.38)", marginBottom: 34, lineHeight: 1.65 }}>
              Start free — upgrade the moment you see the value. No credit card required for the free plan.
            </p>
            <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
              <button data-testid="btn-final-cta-pro"
                onClick={() => handleSubscribe("pro")}
                disabled={isPending || !STRIPE_IS_LIVE}
                className="btn-gold"
                style={{ padding: "14px 36px", borderRadius: 9, fontSize: 13, letterSpacing: "0.04em", opacity: !STRIPE_IS_LIVE ? 0.45 : 1, cursor: !STRIPE_IS_LIVE ? "not-allowed" : "pointer" }}
              >
                {!STRIPE_IS_LIVE ? <>Not Available Yet</> : <><Plane size={14}/> Start Pro Trial — Free 7 Days</>}
              </button>
              <button onClick={() => navigate("/dashboard")}
                className="btn-outline"
                style={{ padding: "14px 30px", fontSize: 13, borderRadius: 9, display: "flex", alignItems: "center", gap: 7 }}
              >
                Launch Dashboard Free
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer style={{ borderTop: "1px solid rgba(255,255,255,0.05)", padding: "22px", textAlign: "center", fontSize: 11, color: "rgba(255,255,255,0.18)" }}>
          © 2026 Squawk King IA · Conroe, Texas · Payments secured by Stripe · Subscriptions managed by RevenueCat
        </footer>
      </div>

      <style>{`
        @keyframes fadeUp { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse  { 0%,100% { opacity: 1; } 50% { opacity: 0.4; } }
        @keyframes spin   { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
