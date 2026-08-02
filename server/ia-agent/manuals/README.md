# IA Manual Library

Aviation maintenance manuals cataloged from **D:** and **C:** drives for Squawk King IA system knowledge.

## Files

| File | Purpose |
|------|---------|
| `manuals-catalog.json` | Full [REDACTED MECHANIC]y (93 PDFs) — path, category, size |
| `manual-knowledge.json` | IA search index — topics, aircraft, excerpts |
| `text/` | Extracted PDF text (when available) |
| `manuals-index.json` | Extraction run status |

## In scope (IA knowledge policy)

| Doc type | Use |
|----------|-----|
| **maintenance_manual** | AMM, MM, SM, OH manuals — procedures, tolerances, adjustments |
| **ipc_parts** | Illustrated Parts Catalogs — P/N lookup, assemblies, figures |
| **parts_reference** | Parts order sheets, worksheets |
| **component_manual** | Bendix, Hartzell, Marvel-Schebler, McCauley, etc. |
| **inspection_procedure** | 50/100hr, annual checklists |
| **avionics_manual** | Garmin G5, G1000, GFC, PMA6000 install/MM |

Shop record PDFs are cataloged but **excluded** from IA retrieval.

## Categories (81 OEM manuals, shop records excluded)

- `engine` — Lycoming O-320, Continental, Rotax 912
- `airframe_cessna` — C172 inspection forms, service refs
- `airframe_piper` — Seneca, PA-28
- `airframe_tecnam` — P2006T AMM/IPC (indexed, 360MB)
- `avionics` — Garmin G5, G1000, GFC 500, PMA6000
- `ignition` — Bendix magneto O/H
- `fuel_carb` — Marvel-Schebler
- `propeller` — Hartzell
- `landing_gear` — Cleveland wheels/brakes, Piper LG AD
- `inspection_procedures` — US Aviation 50/100hr checklists Rev 9

## App integration

- `GET /api/manuals` — list catalog + stats (auth required)
- Troubleshoot IA (`POST /api/troubleshoot/analyze`) injects relevant manual context per squawk

## Refresh

```powershell
powershell -File script/catalog-manuals.ps1
powershell -File script/extract-manual-text.ps1   # optional — slow via Word
node script/build-manual-knowledge.mjs
```

## Primary locations scanned

- `D:\` — Lycoming OM, Garmin, Tecnam Pubs, NEW MAINT. INSPECTION FORMS, Work Docs and cheatsheets
- `D:\Joes Backup` — G1000, annual templates
- `C:\Users\Joepa\OneDrive` — Google Drive imports, continental OH manual