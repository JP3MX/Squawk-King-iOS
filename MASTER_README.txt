SQUAWK KING IA — MASTER COPY (LOCAL SOURCE OF TRUTH)
====================================================
Location:  F:\OneDrive\Desktop\Aviation App Enpire Files\!S-King-cockpit-build-zip\S-King-handoff-main
Build:     jp3-palmas-ata-directives-2026-08-07-v1.0.7
Version:   1.0.7
GitHub:    https://github.com/JP3MX/S-King-handoff  (branch main)
Live URL:  https://squawk.jp3aviation.com (Render / Railway)

THIS IS YOUR ONLY LOCAL MASTER ON THIS PC
-----------------------------------------
Keep the app only under Aviation App Enpire Files (this folder).
All app changes start here. Do not re-extract zips or keep Desktop duplicates.

Consolidated: 2026-08-07
  • ATA iSpec 2200 system/reference organization
  • ia-directives.json v1.1.0 (Immediate Action + ATA merge)
  • reference-refs.json v2 (ATA chapters)
  • Cockpit UI + session cookie fix
  • base44 conversation-id + MaintenanceDisclaimer style props (from 8-2-26-fixed)
  • archive/source-data/JoePalmasLogbooks.csv
  • archive/legacy-server/ (optional old extract modules; not active)

SINGLE CLOUD COPY
-----------------
GitHub (private):  https://github.com/JP3MX/jp3aviation  branch main
Render deploys from that repo via render.yaml in this folder.

WHAT'S INCLUDED
---------------
- Full app source (client, server, shared)
- IA brain: server/ia-agent/ (jp3-palmas-corpus.json, manuals, regulatory, ATA refs)
- Deploy configs: render.yaml, railway.toml, nixpacks.toml
- CI: .github/workflows/visual-regression.yml
- Scripts: script/ (extraction, scrub, build)
- archive/source-data/JoePalmasLogbooks.csv (original logbook export)

EXCLUDED (rebuild locally)
--------------------------
- node_modules/   → run: npm install
- dist/           → run: npm run build
- .env            → copy from .env.example and fill secrets
- data.db         → production DB stays on Railway/Render disk

QUICK START (LOCAL)
-------------------
1. cd "F:\OneDrive\Desktop\Aviation App Enpire Files\!S-King-cockpit-build-zip\S-King-handoff-main"
2. copy .env.example .env
3. npm install
4. npm run build
5. npm start
6. open http://localhost:5000

DEPLOY
------
Render:  Dashboard → Blueprint → JP3MX/jp3aviation (uses render.yaml)
Railway: railway up from this folder (legacy)

WHO TO USE FOR CHANGES
----------------------
Grok / Cursor agent — edit code, build, deploy, push GitHub (THIS folder only)
Perplexity — research and planning only

COLD BACKUPS (zip only — do not develop from extracts)
------------------------------------------------------
- IMMEDIATE ACTION FILES\!S-King-8-2-26-fixed.zip
- IMMEDIATE ACTION FILES\S-King-cockpit-rebuild-claude-fixed.zip
- Desktop\SquawkKingIA_MASTER_v1.0.5.zip (historical)

STALE COPIES (REMOVED OR DO NOT USE)
------------------------------------
- C:\Users\Joepa\Desktop\SquawkKingIA_MASTER  (replaced by this master)
- C:\Users\Joepa\jp3aviation-handoff-extracted
- Aviation App Enpire Files\S-King-handoff-main (duplicate without ATA)
- IMMEDIATE ACTION FILES extracted app trees (use zip cold backups)
- jp3aviation-main-unzip / jp3aviation-handoff-unzip

Updated: 2026-08-07
