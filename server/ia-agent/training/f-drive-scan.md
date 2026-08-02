# F: / D: Drive Scan — IA Training Sources

**Prime mechanic:** [REDACTED MECHANIC] ([REDACTED CERTIFICATE]) @ US Aviation CXO  
**Active corpus:** `jp3-palmas-corpus.json` (extracted from `JoePalmasLogbooks.csv`)  
**Methodology:** `jp3-palmas-methodology.md`

---

## Training policy

- **Learn diagnostic behavior from:** [REDACTED MECHANIC] @ US Aviation CXO only
- **Squawk troubleshooting:** `jp3-palmas-corpus.json` → `squawkCases` (reactive patterns)
- **Inspection discipline:** `jp3-palmas-corpus.json` → `inspectionEntries` + `maintenanceEntries` (annual/100hr thoroughness)
- **No other mechanic corpora** are loaded by the IA agent

---

## Re-extract Joe Palmas logbook data

```powershell
python script/extract-joe-palmas-logbooks.py
```

Source CSV: `JoePalmasLogbooks.csv` (Camp systems export)

Outputs:
- `jp3-palmas-corpus.json`
- `jp3-palmas-methodology.md`
- `jp3-palmas-logbooks-scrubbed.csv`