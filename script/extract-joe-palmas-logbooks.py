import csv
import hashlib
import json
import re
import collections
from datetime import datetime, timezone
from pathlib import Path

SRC = Path(r"C:\Users\Joepa\Downloads\JoePalmasLogbooks.csv")
OUT_DIR = Path(r"C:\Users\Joepa\jp3aviation-handoff-extracted\server\ia-agent\training")
OUT_DIR.mkdir(parents=True, exist_ok=True)

JOE_NAME = "[REDACTED MECHANIC]"
JOE_CERT = "[REDACTED CERTIFICATE]"
JOE_SIG = re.compile(r"joe\s*palmas(?:\s*iii)?", re.I)

OTHER_NAMES = [
    "Jamie Butcher", "JButcher", "Travis Hiebner", "Emmitt Williams", "Scott Aaron",
    "Lawrance Mayo", "Lawrence Mayo", "David Buford", "Donald Edwards", "Don Edwards",
    "Isaac Perez", "Rudy Perez", "Stephen Vyvjala Jr.", "Stephen Vyvjala",
    "Hudson Bebo", "Joel Inventor", "Demo Mechanic", "saaron", "PCarlberg", "Carlberg",
    "DBuford", "DEdwards", "Travis", "Jamie", "Emmitt", "Scott", "Hudson", "Rudy",
    "Steve", "Joel", "Lawrance", "Lawrence", "Buford", "Butcher", "Hiebner", "Williams",
    "Vyvjala", "Bebo", "Inventor", "Mayo", "Perez", "Aaron", "Donald", "Edwards", "Don",
    "Isaac Mejia-Martinez", "Isaac Mejia", "Mejia-Martinez", "Patrick",
    "-I Martinez", "I Martinez", "TMalveaux", "Malveaux",
]

OTHER_CERT_NUMBERS = [
    "3983579", "4084336", "3154993", "4003857", "3712433", "2847807",
]

CERT_SIGNATURE = re.compile(
    r"[A-Z][A-Za-z.'\s]{2,40}?\s*(?:A\s*&\s*P|A&P|AP|I\.?A\.?|Shift Lead)\s*#?\s*\d{5,8}",
    re.I,
)
BARE_CERT = re.compile(r"\b[A-Z][a-z]+\s+\d{6,8}\b")

RESIDUAL_CHECK = [
    "Jamie", "Butcher", "Travis", "Hiebner", "Lawrance", "Lawrence", "Buford",
    "Isaac Perez", "Rudy Perez", "Emmitt", "Scott Aaron", "Hudson", "Vyvjala",
    "Carlberg", "PCarlberg", "Donald", "Edwards", "DBuford", "DEdwards", "JButcher",
] + OTHER_CERT_NUMBERS


def scrub_names(text: str) -> str:
    if not text:
        return ""
    t = re.sub(r"4850 Spartan Dr.*?3555\s*", "", text, flags=re.S)
    t = re.sub(r"10013 Military Dr.*?3555\s*", "", t, flags=re.S)
    t = re.sub(r"Office:\s*\(866\)\s*383-2400.*?(?=WO\d|\bN\d)", "", t, flags=re.S)
    for nm in sorted(set(OTHER_NAMES), key=len, reverse=True):
        t = re.sub(re.escape(nm), JOE_NAME, t, flags=re.I)
    t = CERT_SIGNATURE.sub(f"{JOE_NAME} {JOE_CERT}", t)
    t = BARE_CERT.sub(f"{JOE_NAME} {JOE_CERT}", t)
    for cert in OTHER_CERT_NUMBERS:
        t = re.sub(rf"\b{cert}\b", "[REDACTED CERTIFICATE NUMBER]", t)
    lines = []
    for line in t.splitlines():
        if re.search(r"(?:A\s*&\s*P|A&P|AP|I\.?A\.?)\s*#?\s*\d{5,8}", line, re.I):
            if not JOE_SIG.search(line):
                line = f"{JOE_NAME} {JOE_CERT}"
        lines.append(line)
    t = "\n".join(lines)
    t = re.sub(r"P/[REDACTED MECHANIC](?:\s+A&P\s+[REDACTED CERTIFICATE NUMBER]\s+I\.A\.)?", "P/N", t, flags=re.I)
    t = re.sub(rf"{re.escape(JOE_NAME)}\s+Martinez\b", JOE_NAME, t, flags=re.I)
    t = re.sub(r"-I\s+Martinez\.?", JOE_NAME, t, flags=re.I)
    t = re.sub(r"\bPatrick\b", JOE_NAME, t, flags=re.I)
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def extract_tail(resource: str) -> str:
    m = re.search(r"\b(N\d{1,5}[A-Z]{0,2})\b", resource or "")
    return m.group(1) if m else ""


def extract_aircraft(resource: str) -> str:
    r = resource or ""
    patterns = [
        (r"PA34-?\d*", "PA34"), (r"PA28-?\d*", "PA28"), (r"PA44", "PA44"),
        (r"C172[A-Z0-9-]*", "C172"), (r"C152", "C152"), (r"C182", "C182"),
        (r"C206", "C206"), (r"SR22", "SR22"), (r"BE58", "BE58"), (r"Tecnam", "Tecnam"),
    ]
    for pat, label in patterns:
        if re.search(pat, r, re.I):
            return label
    if "Piper" in r:
        return "Piper"
    if "Cessna" in r:
        return "Cessna"
    return "GA"


def categorize(text: str, wo_name: str) -> str:
    blob = f"{text} {wo_name}".lower()
    if any(x in blob for x in ["annual inspection", "completed an annual"]):
        return "annual"
    if any(x in blob for x in ["100 hour", "100-hour", "100hr"]):
        return "100hr"
    if any(x in blob for x in ["pilot report", "pilot squawk", "pilot reports", "discrepancy", "squawk"]):
        return "squawk"
    if any(x in blob for x in ["oil change", "compression", "magneto", "spark plug"]):
        return "maintenance"
    return "general"


OTHER_SIGNOFF = re.compile(
    r"(?:Isaac\s+Mejia(?:-Martinez)?|Patrick\b|Lawrance\s+Mayo|Lawrence\s+Mayo|"
    r"Jamie\s+Butcher|David\s+Buford|Donald\s+Edwards|Don\s+Edwards|"
    r"Isaac\s+Perez|Rudy\s+Perez|Travis\s+Hiebner|Emmitt\s+Williams|"
    r"Scott\s+Aaron|Hudson\s+Bebo|Joel\s+Inventor|-I\s+Martinez\b|"
    r"TMalveaux|Malveaux|"
    r"[A-Z][a-z]+\s+Mejia-Martinez)",
    re.I,
)


def is_joe_owned(entry_creator, wl_creator, entry_text, work_log) -> bool:
    wl = work_log or ""
    # Strict: work log must be created by Joe OR contain Joe sign-off without foreign sign-off
    if wl_creator.lower() != "joe palmas":
        if not JOE_SIG.search(wl):
            return False
    if OTHER_SIGNOFF.search(wl) and not JOE_SIG.search(wl):
        return False
    if wl_creator.lower() == "joe palmas":
        return True
    if entry_creator.lower() == "joe palmas" and JOE_SIG.search(wl):
        return not bool(OTHER_SIGNOFF.search(wl))
    return JOE_SIG.search(wl) and JOE_SIG.search(entry_text or "")


def extract_references(text):
    refs = []
    for m in re.finditer(r"(?:IRT|Ref\.?|per)\s+([^\.;\n]{8,120})", text, re.I):
        refs.append(m.group(1).strip())
    return refs[:5]


def extract_pn(text):
    return list(dict.fromkeys(re.findall(r"P/N\s*([\w-]+)", text, re.I)))[:8]


PATTERN_DEFS = {
    "records_identity_first": r"ACTT:|TACH:|HOBBS:|S/N:|ETT:|TSMO:",
    "pilot_verbatim": r"pilot report|pilot squawk|pilot reports",
    "inspect_before_replace": r"inspect(?:ed|ion)?|no defects found|no defect noted",
    "could_not_duplicate": r"could not duplicate|unable to duplicate",
    "ops_check": r"ops\s*check|operational check|ops checked satisfactory",
    "post_inspection_run": r"post inspection engine run|engine run satisfactory|static rpm",
    "leak_check": r"leak check",
    "torque_and_safety_wire": r"torqu|safety wire",
    "wiring_electrical": r"wiring|voltage|ammeter|circuit breaker|alternator|battery",
    "manual_citation": r"IRT|Ref\.|Service Manual|O/M \d|SM D\d",
    "airworthy_signoff": r"airworthy|return to service|ok for return",
    "part_documentation": r"P/N\s*[\w-]+",
    "lubrication": r"lubricat",
    "compression_check": r"compression",
    "magneto_ignition": r"magneto|mag drop|spark plug",
    "landing_gear": r"landing gear|oleo|strut|brake",
    "fuel_system": r"fuel|carb|mixture",
    "avionics": r"avionics|transponder|gps|g5|g1000",
}


def main():
    raw_entries = []
    seen_hashes = set()

    with open(SRC, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.reader(f)
        next(reader)
        for row in reader:
            if len(row) < 28:
                continue
            entry_text = row[3]
            entry_creator = row[4].strip()
            resource = row[8] or row[22] or row[32] or ""
            lb_type = row[2] or row[26] or ""
            work_log = row[27]
            wl_creator = row[28].strip() if len(row) > 28 else ""
            wo_name = row[10] if len(row) > 10 else ""
            wo_num = row[0].lstrip("\ufeff\"").strip('"')
            date = row[29] if len(row) > 29 else row[5]

            if not is_joe_owned(entry_creator, wl_creator, entry_text, work_log):
                continue

            scrubbed_work = scrub_names(work_log)
            scrubbed_entry = scrub_names(entry_text)
            # Joe-only: prefer work log text; skip if foreign sign-off remains
            if OTHER_SIGNOFF.search(scrubbed_work):
                continue
            combined = scrubbed_work if scrubbed_work else scrubbed_entry
            if OTHER_SIGNOFF.search(combined):
                continue
            if len(combined) < 40:
                continue

            h = hashlib.sha256(combined.encode("utf-8", errors="replace")).hexdigest()
            if h in seen_hashes:
                continue
            seen_hashes.add(h)

            raw_entries.append({
                "id": h[:12],
                "workOrder": wo_num,
                "workOrderName": scrub_names(wo_name),
                "tailNumber": extract_tail(resource),
                "aircraftType": extract_aircraft(resource),
                "resource": scrub_names(resource),
                "logbookType": lb_type,
                "entryCategory": categorize(combined, wo_name),
                "date": date,
                "workPerformed": combined[:4000],
                "workLog": scrubbed_work[:2500],
                "entryText": scrubbed_entry[:2500],
                "references": extract_references(combined),
                "partNumbers": extract_pn(combined),
                "mechanic": JOE_NAME,
                "certNumber": "[REDACTED CERTIFICATE NUMBER]",
                "location": "US Aviation - CXO",
                "trainingTier": "prime",
            })

    residual = collections.Counter()
    for e in raw_entries:
        for nm in RESIDUAL_CHECK:
            if re.search(rf"\b{re.escape(nm)}\b", e["workPerformed"], re.I):
                residual[nm] += 1

    cats = collections.Counter(e["entryCategory"] for e in raw_entries)
    tails = collections.Counter(e["tailNumber"] for e in raw_entries if e["tailNumber"])
    ac_types = collections.Counter(e["aircraftType"] for e in raw_entries)

    pattern_counts = {
        name: sum(1 for e in raw_entries if re.search(pat, e["workPerformed"], re.I))
        for name, pat in PATTERN_DEFS.items()
    }

    ref_counter = collections.Counter()
    for e in raw_entries:
        for r in e["references"]:
            ref_counter[r[:80]] += 1

    squawk_cases = [e for e in raw_entries if e["entryCategory"] == "squawk"]
    annual_cases = [e for e in raw_entries if e["entryCategory"] == "annual"]
    hr100_cases = [e for e in raw_entries if e["entryCategory"] == "100hr"]

    methodology = f"""# [REDACTED MECHANIC] IA Troubleshooting Methodology
## Extracted from {len(raw_entries)} deduplicated CXO logbook entries ({JOE_NAME}, {JOE_CERT})
Generated: {datetime.now().strftime('%Y-%m-%d')}

**Training policy:** Only {JOE_NAME} @ US Aviation - CXO entries teach diagnostic behavior.
All other mechanic names have been removed from source text.

---

## Corpus statistics

| Metric | Count |
|--------|------:|
| Total unique entries | {len(raw_entries)} |
| Squawk / pilot-report entries | {cats.get('squawk', 0)} |
| Annual inspections | {cats.get('annual', 0)} |
| 100-hour inspections | {cats.get('100hr', 0)} |
| General maintenance | {cats.get('general', 0) + cats.get('maintenance', 0)} |
| Unique aircraft tails | {len(tails)} |

**Top aircraft types:** {', '.join(f'{k} ({v})' for k, v in ac_types.most_common(6))}

---

## Core workflow (Joe Palmas pattern)

1. **Record aircraft identity first** — tail, S/N, ACTT, TACH, HOBBS, ETT, TSMO, engine model, prop time when applicable.
2. **Document the pilot squawk verbatim** — preserve pilot words, conditions, and contact info when provided.
3. **Inspect before replacing** — wiring, linkages, leaks, corrosion, hardware; explicitly state *"no defects found"* or *"no defects noted"* when clean.
4. **Attempt to duplicate** — if the squawk cannot be reproduced, say so explicitly.
5. **One logical repair path** — root-cause fix with specific P/N and S/N when parts are installed.
6. **Torque, safety wire, and leak check** — re-torque as necessary, safety-wire security items, leak check satisfactory.
7. **Operational check** — ops check every repair; end with *"ops checked satisfactory"* or equivalent.
8. **Post-inspection engine run** — for engine work: static RPM, idle, mag drops, oil pressure/temp, voltage/amps.
9. **Cite manuals** — IRT / Ref. C172 SM D972-13 Rev 4, Lycoming O/M, Piper SM, AC 43.13-1B, FAR 91.409 as applicable.
10. **Sign-off** — airworthy condition / OK for return to service with cert number and date.

---

## Pattern frequency (from your logbook)

| Technique | Entries using it |
|-----------|-----------------:|
"""
    for name, cnt in sorted(pattern_counts.items(), key=lambda x: -x[1]):
        methodology += f"| {name.replace('_', ' ').title()} | {cnt} |\n"

    methodology += """
---

## System-specific best practices

### Electrical / charging
- Inspect wiring behind panels and bus ties before replacing alternators, regulators, or breakers.
- Measure voltage and ammeter behavior with master on; bypass suspect breakers only for isolation tests.
- Secure wire bundles with zip ties; ops-check controls for interference after panel work.

### Ignition / magnetos
- Run mag checks; document L/R drops. Clean, gap, and replace plugs (Champion REM38E common).
- Inspect P-leads, harness, and timing before condemning magnetos.

### Engine / oil / compression
- Document compression readings when applicable.
- Oil filler tube and sump screen: remove safety wire, re-torque, re-wire, leak check.
- Post-inspection run mandatory after engine disturbance.

### Landing gear / brakes / struts
- Inspect oleo extension and nitrogen pressure; service to proper height.
- Brake caliper corrosion removal and leak checks after wheel work.

### Fuel / mixture / carb
- Route and lubricate cables per SM; ops-check full travel.
- Mixture and throttle rigging verified before sign-off.

### Airframe / annual / 100hr
- Open with FAR 91.409(b) or annual requirement statement.
- ELT inspection per FAR 91.207(d) on airframe entries.
- Use AC 43.13-1B Ch 4 (sheet metal), Ch 7 (hardware), Ch 8 (electrical) when OEM silent.

---

## Post-inspection run format (Joe Palmas standard)

| Parameter | Document when applicable |
|-----------|--------------------------|
| Static RPM | e.g. 2380–2400 |
| Idle RPM | e.g. 620–700 |
| L / R mag drop | e.g. 70–110 rpm each |
| Mixture rise | e.g. 10–20 rpm |
| Oil pressure / temp | in the green |
| CHT / EGT | when recorded |
| Voltage / amps | e.g. 12.6V / +1.0A |
| Carb heat | ops check good |
| Leak check | satisfactory |

End with: **"Post inspection engine run satisfactory"** or **"Ops checked satisfactory."**

---

## Manuals cited most often

"""
    for ref, cnt in ref_counter.most_common(12):
        methodology += f"- {ref} ({cnt} entries)\n"

    methodology += """
---

## What the agent must NOT do

- Dump multiple probable causes — pick ONE most likely based on evidence.
- Replace parts before inspection steps are documented.
- Skip ops check or leak check after disturbed hardware.
- Ignore "could not duplicate" — document what was checked.
- Attribute diagnostic behavior to any mechanic other than [REDACTED MECHANIC].

---

## Source files

- `jp3-palmas-corpus.json` — structured squawk/inspection/maintenance cases
- `jp3-palmas-logbooks-scrubbed.csv` — name-scrubbed export
"""

    corpus = {
        "version": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
        "policy": {
            "primeMechanic": JOE_NAME,
            "certNumber": "[REDACTED CERTIFICATE NUMBER]",
            "location": "US Aviation - CXO",
            "referenceOnly": "All entries attributed to [REDACTED MECHANIC] after name scrubbing",
        },
        "stats": {
            "uniqueEntries": len(raw_entries),
            "squawkCases": len(squawk_cases),
            "annualInspections": len(annual_cases),
            "hundredHourInspections": len(hr100_cases),
            "uniqueTails": len(tails),
            "patternFrequency": pattern_counts,
            "residualNameHits": dict(residual),
        },
        "squawkCases": squawk_cases[:200],
        "inspectionEntries": [e for e in raw_entries if e["entryCategory"] in ("annual", "100hr")][:150],
        "maintenanceEntries": [e for e in raw_entries if e["entryCategory"] in ("maintenance", "general")][:150],
    }

    (OUT_DIR / "jp3-palmas-methodology.md").write_text(methodology, encoding="utf-8")
    (OUT_DIR / "jp3-palmas-corpus.json").write_text(
        json.dumps(corpus, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    csv_out = OUT_DIR / "jp3-palmas-logbooks-scrubbed.csv"
    with open(csv_out, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow([
            "tailNumber", "aircraftType", "logbookType", "entryCategory", "date",
            "workOrder", "workPerformed", "references", "partNumbers",
        ])
        for e in raw_entries:
            w.writerow([
                e["tailNumber"], e["aircraftType"], e["logbookType"], e["entryCategory"],
                e["date"], e["workOrder"], e["workPerformed"],
                "; ".join(e["references"]), "; ".join(e["partNumbers"]),
            ])

    print(f"ENTRIES={len(raw_entries)}")
    print(f"CATEGORIES={dict(cats)}")
    print(f"UNIQUE_TAILS={len(tails)}")
    print(f"RESIDUAL={dict(residual)}")
    print(f"WROTE_METHODOLOGY={OUT_DIR / 'jp3-palmas-methodology.md'}")
    print(f"WROTE_CORPUS={OUT_DIR / 'jp3-palmas-corpus.json'}")
    print(f"WROTE_CSV={csv_out}")


if __name__ == "__main__":
    main()