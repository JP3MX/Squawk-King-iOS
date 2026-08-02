SQUAWK KING IA — MASTER COPY (LOCAL SOURCE OF TRUTH)
====================================================
Location:  C:\Users\Joepa\Desktop\SquawkKingIA_MASTER
Build:     jp3-palmas-only-2026-07-02-v1.0.5
Version:   1.0.5
Live URL:  https://squawk.jp3aviation.com (Railway → migrating to Render)

THIS IS YOUR ONLY LOCAL MASTER
------------------------------
Keep this folder on your Desktop. All app changes start here.
Do not edit stale copies in Downloads or jp3aviation-handoff-extracted elsewhere.

SINGLE CLOUD COPY
-----------------
GitHub (private):  https://github.com/JP3MX/jp3aviation  branch main
Render deploys from that repo via render.yaml in this folder.

Note: GitHub may be behind this Desktop master until you run a full sync push.
Production v1.0.5 (Joe Palmas brain) was last deployed via Railway CLI from the
handoff folder — this Desktop master is that same codebase.

WHAT'S INCLUDED
---------------
- Full app source (client, server, shared)
- IA brain: server/ia-agent/ (jp3-palmas-corpus.json, manuals, regulatory)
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
1. cd C:\Users\Joepa\Desktop\SquawkKingIA_MASTER
2. copy .env.example .env
3. npm install
4. npm run build
5. npm start
6. open http://localhost:5000

DEPLOY
------
Render:  Dashboard → Blueprint → JP3MX/jp3aviation (uses render.yaml)
Railway: railway up from this folder (legacy; moving to Render)

WHO TO USE FOR CHANGES
----------------------
Cursor / Grok agent — edit code, build, deploy, push GitHub (tell it to use THIS folder)
Perplexity — research and planning only (cannot edit files or deploy)

STALE COPIES (DO NOT USE)
-------------------------
- C:\Users\Joepa\jp3aviation-handoff-extracted
- C:\Users\Joepa\jp3aviation-github-push
- C:\Users\Joepa\Downloads\SquawkKingIA_MASTER_BACKUP_2026-07-03
- C:\Users\Joepa\Downloads\jp3aviation-handoff-unzip
- C:\Users\Joepa\Downloads\jp3aviation-main-unzip
- C:\Users\Joepa\Desktop\jp3aviation-handoff-slim.zip

Created: 2026-07-03