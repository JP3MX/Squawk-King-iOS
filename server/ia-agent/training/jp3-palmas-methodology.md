# [REDACTED MECHANIC] IA Troubleshooting Methodology
## Extracted from 422 deduplicated CXO logbook entries ([REDACTED MECHANIC], [REDACTED CERTIFICATE])
Generated: 2026-07-02

**Training policy:** Only [REDACTED MECHANIC] @ US Aviation - CXO entries teach diagnostic behavior.
All other mechanic names have been removed from source text.

---

## Corpus statistics

| Metric | Count |
|--------|------:|
| Total unique entries | 422 |
| Squawk / pilot-report entries | 31 |
| Annual inspections | 120 |
| 100-hour inspections | 104 |
| General maintenance | 167 |
| Unique aircraft tails | 30 |

**Top aircraft types:** Cessna (344), PA34 (78)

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
| Inspect Before Replace | 246 |
| Ops Check | 119 |
| Manual Citation | 97 |
| Part Documentation | 86 |
| Torque And Safety Wire | 53 |
| Fuel System | 45 |
| Wiring Electrical | 44 |
| Airworthy Signoff | 33 |
| Landing Gear | 24 |
| Avionics | 22 |
| Magneto Ignition | 20 |
| Lubrication | 19 |
| Leak Check | 14 |
| Pilot Verbatim | 10 |
| Records Identity First | 4 |
| Compression Check | 4 |
| Could Not Duplicate | 2 |
| Post Inspection Run | 0 |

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

- Piper PA-34-200 SM (3 entries)
- D972-13: Revision - 4, Revision Date - Mar 1, 2004 (3 entries)
- Lycoming O/M 60294-7 dated 7/1/2011 (3 entries)
- Lycoming Operator's manual 60297-30 rev date 10/01/2006 (2 entries)
- C152 [REDACTED MECHANIC] [REDACTED CERTIFICATE] I (2 entries)
- C152 MM D2064 rev (2 entries)
- Piper PA-34-200 [REDACTED MECHANIC] [REDACTED CERTIFICATE] I (2 entries)
- Lycoming O/H MM (2 entries)
- C152 SM specifications (2 entries)
- PA-34-200 SM (1 entries)
- pucks qty2 P/N  MS28775-221 (1 entries)
- Piper Seneca MM 753-817 PR191130 (1 entries)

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
