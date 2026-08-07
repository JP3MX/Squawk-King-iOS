# Squawk King IA — Master Backup Reference
**Owner:** JP3 (A&P/IA)  
**App:** Squawk King IA — Professional Aviation Maintenance Command Center  
**Repo:** github.com/JP3MX/jp3aviation  
**Deployed:** Railway (jp3aviation-production.up.railway.app)  
**Last updated:** 2026-07-03  

---

## What This App Is

A professional aviation maintenance web app and AI-powered squawk troubleshooter.
Mechanics log squawks, track maintenance, and get step-by-step AI diagnostic guidance
backed by JP3's real-world techniques, 80+ aviation manuals, and FAR/AC references.

No generic AI — every diagnostic response is shaped by JP3 methodology and real squawk cases.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS |
| Backend | Node.js + Express + TypeScript |
| Database | SQLite (better-sqlite3 + Drizzle ORM) |
| AI | OpenAI GPT-4o-mini (context built from JP3 corpus) |
| Payments | Stripe (3-tier: Free / Pro $19/mo / Enterprise $79/mo) |
| Deployment | Railway (auto-deploys from GitHub main branch) |

---

## Directory Structure

```
squawk-king/
├── client/                          ← Frontend (React)
│   └── src/
│       ├── pages/                   ← App screens
│       │   ├── LandingPage.tsx      ← Public homepage
│       │   ├── PricingPage.tsx      ← 3-tier pricing (Free/$19/$79) — 14-day trial
│       │   ├── DashboardPage.tsx    ← Main mechanic dashboard
│       │   ├── TroubleshooterPage.tsx ← AI squawk diagnostic UI
│       │   ├── LogbookPage.tsx      ← Maintenance logbook
│       │   ├── DiagnosticsPage.tsx  ← System diagnostics
│       │   ├── LoginPage.tsx        ← Auth
│       │   └── AdminPanelPage.tsx   ← Admin controls
│       ├── components/
│       │   ├── UpgradeGate.tsx      ← Plan limit wall (shows upgrade prompt)
│       │   └── ui/                  ← shadcn/ui component library
│       ├── hooks/
│       │   └── useSubscription.ts   ← React hook for plan/limits/usage
│       ├── context/
│       │   ├── AuthContext.tsx      ← User auth state
│       │   └── AircraftContext.tsx  ← Selected aircraft state
│       └── lib/
│           └── purchases.ts         ← Stripe checkout helpers
│
├── server/                          ← Backend (Express)
│   ├── routes.ts                    ← All API routes
│   ├── storage.ts                   ← SQLite database layer (Drizzle)
│   ├── index.ts                     ← Server entry point
│   ├── planLimits.ts                ← Plan tier limits (Free/Pro/Enterprise)
│   ├── planGates.ts                 ← Express middleware enforcing limits
│   └── ia-agent/                   ← *** JP3 INTELLIGENCE ENGINE ***
│       ├── agent.ts                 ← Core: builds AI system prompt from JP3 data
│       ├── manuals.ts               ← Manual knowledge retrieval + scoring
│       ├── regulatory.ts            ← FAR + AC 43.13-1B section lookup
│       ├── paths.ts                 ← Directory path constants
│       ├── training/
│       │   ├── jp3-techniques-corpus.json  ← JP3 real squawk cases (THE CORE DATA)
│       │   ├── methodology.md              ← JP3 diagnostic methodology
│       │   └── f-imports/                  ← Personal experience logs + squawk entries
│       ├── manuals/
│       │   ├── manual-knowledge.json       ← Indexed manual metadata
│       │   ├── manuals-catalog.json        ← Manual catalog
│       │   └── text/                       ← 80+ extracted aviation manual texts
│       └── regulatory/
│           ├── ac-43-13-1b.json            ← AC 43.13-1B chapter index
│           └── far-reference.json          ← FAR Parts 43/91/65 section index
│
├── shared/
│   └── schema.ts                    ← Database schema (Drizzle) — users, aircraft,
│                                       logbook_entries, troubleshoot_sessions,
│                                       subscriptions tables
│
├── .env.example                     ← Template for environment variables
├── package.json                     ← Dependencies
├── railway.toml                     ← Railway deployment config
└── MASTER_README.md                 ← This file
```

---

## Subscription Tiers

| | Free | Pro | Enterprise |
|---|---|---|---|
| Price | Free | $19/mo or $15/mo annual ($180/yr) | $79/mo or $65/mo annual ($780/yr) |
| Aircraft | 1 | 5 | Unlimited |
| Work orders/mo | 3 | Unlimited | Unlimited |
| AI queries/mo | 5 | 50 | Unlimited |
| Export (PDF) | No | Yes | Yes |
| Team seats | 1 | 1 | 10 |
| API access | No | No | Yes |
| Trial | — | 14-day free | 14-day free |

---

## JP3 Intelligence Engine (ia-agent/)

This is what makes the app unique. When a mechanic submits a squawk:

1. **agent.ts** calls `buildIASystemPrompt(symptom, aircraftType)`
2. Loads JP3 methodology from `methodology.md`
3. Scores `jp3-techniques-corpus.json` against the symptom — finds closest real JP3 squawk cases
4. Scores 80+ manuals via `manuals.ts` — injects relevant excerpts (Garmin, Lycoming, etc.)
5. Scores FAR/AC via `regulatory.ts` — surfaces relevant CFR sections and AC 43.13-1B chapters
6. Sends the enriched system prompt to GPT-4o-mini
7. Returns structured JSON: likelyCause, nextStep, whyThisStep, severity, system

**Attribution:** All diagnostic methodology, squawk cases, and techniques are JP3's own work.
No external names or third-party methodologies are used.

---

## Environment Variables (Railway)

```
OPENAI_API_KEY=sk-...                     Required — AI diagnostics
SESSION_SECRET=...                        Required — long random string
SQLITE_PATH=data.db                       Required — database file
STRIPE_SECRET_KEY=sk_live_...             Required for payments
STRIPE_PRICE_PRO_MONTHLY=price_...        Stripe price ID
STRIPE_PRICE_PRO_ANNUAL=price_...         Stripe price ID
STRIPE_PRICE_ENTERPRISE_MONTHLY=price_... Stripe price ID
STRIPE_PRICE_ENTERPRISE_ANNUAL=price_...  Stripe price ID
STRIPE_WEBHOOK_SECRET=whsec_...           Stripe webhook signing secret
VITE_STRIPE_LIVE=true                     Enables checkout buttons
APP_URL=https://jp3aviation-production.up.railway.app
```

---

## Stripe Webhook Setup

1. Go to dashboard.stripe.com/webhooks
2. Add endpoint: `https://jp3aviation-production.up.railway.app/api/stripe/webhook`
3. Select events:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
   - `customer.subscription.trial_will_end`
4. Copy signing secret → set as `STRIPE_WEBHOOK_SECRET` in Railway

---

## Key API Routes

| Method | Route | Description |
|---|---|---|
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Login |
| GET | /api/fleet | Get user's aircraft |
| POST | /api/fleet | Add aircraft (gated: 1/5/unlimited) |
| POST | /api/logbook | Add work order (gated: 3/mo free) |
| POST | /api/troubleshoot/analyze | AI step-by-step diagnosis (gated: 5/50/unlimited) |
| POST | /api/troubleshoot/diagnose | Full AI diagnostic session |
| GET | /api/subscription/status | Current plan + status |
| GET | /api/subscription/limits | Current limits + live usage counts |
| POST | /api/stripe/create-checkout-session | Start Stripe checkout |
| POST | /api/stripe/webhook | Stripe event handler |
| GET | /api/health | Health check |

---

## Deployment

Railway auto-deploys on every push to `main` on GitHub.
Manual redeploy: Railway dashboard → your project → Deploy → Redeploy.

SQLite database persists at `/data/data.db` on Railway's persistent volume.
Set `SQLITE_PATH=data.db` in Railway variables.

---

## Backup Strategy (Recommended)

1. **This zip** — store on external drive + Google Drive
2. **GitHub** — github.com/JP3MX/jp3aviation (source of truth)
3. **Railway** — live deployment with persistent SQLite
4. **Google Drive** — keep updated zip here monthly

To restore from this backup:
1. Unzip
2. `npm install`
3. Copy `.env.example` to `.env` and fill in keys
4. `npm run build`
5. `npm start`

