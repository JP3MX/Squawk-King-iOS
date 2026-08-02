"""
Scrub ALL person names from server/ia-agent — only [REDACTED MECHANIC] may remain.
Run: python script/scrub-ia-agent-names.py
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IA = ROOT / "server" / "ia-agent"

JOE = "[REDACTED MECHANIC]"
JOE_SIG = f"{JOE} [REDACTED CERTIFICATE]"

# Personal / non-aviation manual extracts — remove entirely
DELETE_MANUAL_TEXT = {
    "CapitalOne_Credit_Card_Letters.pdf.txt",
    "DirectDepositAppFSCU.pdf.txt",
    "42199861001_STMT_10252025_419665_3941.pdf.txt",
    "Joe_Palmas_Eval22.pdf.txt",
    "Shop_Etiquette_Bullet_Points_Final_Joe_Palmas_III_1_.pdf.txt",
}

# Explicit names / abbreviations found in shop data
OTHER_NAMES = [
    "Jamie Butcher", "JButcher", "Travis Hiebner", "Emmitt Williams", "Scott Aaron",
    "Lawrance Mayo", "Lawrence Mayo", "David Buford", "Donald Edwards", "Don Edwards",
    "Isaac Perez", "Rudy Perez", "Stephen Vyvjala Jr.", "Stephen Vyvjala",
    "Hudson Bebo", "Joel Inventor", "PCarlberg", "Carlberg", "Lawrance Mayo",
    "DBuford", "DEdwards", "JButcher", "saaron", "Demo Mechanic",
    "Isaac Mejia-Martinez", "Isaac Mejia", "Mejia-Martinez", "Isaac Perez",
    "Patrick", "-I Martinez", "I Martinez", "TMalveaux", "Malveaux",
    "Travis Hiebner", "Emmitt Williams", "Jamie", "Butcher", "Travis", "Emmitt",
    "Hudson", "Bebo", "Inventor", "Buford", "Edwards", "Perez", "Mayo", "Hiebner",
    "Williams", "Vyvjala", "Carlberg", "Aaron", "Lawrance", "Lawrence", "Rudy",
    "Scott", "Steve", "Joel", "Donald", "Don ", "Don\t",
]

# Cert numbers that are NOT Joe's — replace sign-off blocks
OTHER_CERTS = re.compile(
    r"(?:A\s*&\s*P|A&P|AP|I\.?A\.?)\s*#?\s*(?![REDACTED CERTIFICATE NUMBER])\d{5,8}",
    re.I,
)

CERT_SIGNATURE = re.compile(
    r"[A-Za-z][A-Za-z.'\s]{1,45}?\s*(?:A\s*&\s*P|A&P|AP|I\.?A\.?|Shift Lead)\s*#?\s*\d{5,8}",
    re.I,
)

# Abbreviated shop IDs: DBuford 4003857, DEdwards. 3154993
ABBREV_CERT = re.compile(
    r"\b[A-Z][a-z]{0,12}\s*\.?\s*\d{6,8}\b",
)

# Name + cert without A&P label
NAME_CERT = re.compile(
    r"\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}\s+#?\s*(?:A\s*&\s*P\s*)?\d{6,8}\b",
)

# A&P certificate numbers that are NOT Joe's
OTHER_CERT_NUMBERS = [
    "3983579", "4084336", "3154993", "4003857", "3712433", "2847807", "4084336",
]

RESIDUAL_PATTERNS = [
    r"\bJamie\b", r"\bButcher\b", r"\bTravis\b", r"\bHiebner\b", r"\bEmmitt\b",
    r"\bWilliams\b", r"\bBuford\b", r"\bEdwards\b", r"\bDonald\b", r"\bDon Edwards\b",
    r"\bMayo\b", r"\bCarlberg\b", r"\bPCarlberg\b", r"\bHudson\b", r"\bBebo\b",
    r"\bVyvjala\b", r"\bInventor\b", r"\bDBuford\b", r"\bDEdwards\b", r"\bJButcher\b",
    r"\bsaaron\b", r"\bScott Aaron\b", r"\bIsaac\b", r"\bMejia\b",
    r"\bPatrick\b", r"-I Martinez", r"TMalveaux", r"Malveaux",
] + [re.escape(c) for c in OTHER_CERT_NUMBERS]

JOE_KEEP = re.compile(r"joe\s*palmas", re.I)


def scrub_text(text: str) -> str:
    if not text:
        return text
    t = text

    for nm in sorted(set(OTHER_NAMES), key=len, reverse=True):
        if nm.strip().lower() in ("don", "don "):
            t = re.sub(r"\bDon Edwards\b", JOE_SIG, t, flags=re.I)
            t = re.sub(r"\bDonald Edwards\b", JOE_SIG, t, flags=re.I)
            continue
        t = re.sub(re.escape(nm), JOE, t, flags=re.I)

    t = CERT_SIGNATURE.sub(JOE_SIG, t)
    t = OTHER_CERTS.sub("[REDACTED CERTIFICATE]", t)

    # DBuford 4003857 style
    def repl_abbrev(m: re.Match) -> str:
        block = m.group(0)
        if JOE_KEEP.search(block) or "[REDACTED CERTIFICATE NUMBER]" in block:
            return block
        return JOE_SIG

    t = ABBREV_CERT.sub(repl_abbrev, t)

    def repl_name_cert(m: re.Match) -> str:
        block = m.group(0)
        if JOE_KEEP.search(block) or "[REDACTED CERTIFICATE NUMBER]" in block:
            return block
        return JOE_SIG

    t = NAME_CERT.sub(repl_name_cert, t)

    for cert in OTHER_CERT_NUMBERS:
        t = re.sub(rf"\b{cert}\b", "[REDACTED CERTIFICATE NUMBER]", t)

    # Corrected By: saaron → [REDACTED MECHANIC]
    t = re.sub(r"Corrected By:\s*[^\n,;]+", f"Corrected By: {JOE}", t, flags=re.I)

    # Signature lines with foreign names
    t = re.sub(
        r"Signature:\s*(?!Joe)[^\n/]{2,60}",
        f"Signature: {JOE}",
        t,
        flags=re.I,
    )

    # Collapse duplicate Joe sign-off blocks from repeated scrub passes
    t = re.sub(
        rf"(?:{re.escape(JOE)}\s*{re.escape(JOE_SIG)}(?:\s*I\.?A\.?)?\s*){{2,}}",
        f"{JOE} {JOE_SIG} ",
        t,
        flags=re.I,
    )
    t = re.sub(r"(?:I\.?A\.?\s*){2,}", "I.A. ", t)
    t = re.sub(rf"{re.escape(JOE_SIG)}\s*I\.?A\.?", JOE_SIG, t, flags=re.I)

    # Repair part-number corruption from earlier scrubs (P/N must never become P/Joe...)
    t = re.sub(r"P/[REDACTED MECHANIC](?:\s+A&P\s+[REDACTED CERTIFICATE NUMBER]\s+I\.A\.)?", "P/N", t, flags=re.I)
    t = re.sub(rf"{re.escape(JOE)}\s+Martinez\b", JOE, t, flags=re.I)
    t = re.sub(r"-I\s+Martinez\.?", JOE, t, flags=re.I)

    return t


def scrub_json_obj(obj):
    if isinstance(obj, str):
        return scrub_text(obj)
    if isinstance(obj, list):
        return [scrub_json_obj(x) for x in obj]
    if isinstance(obj, dict):
        return {k: scrub_json_obj(v) for k, v in obj.items()}
    return obj


def process_file(path: Path) -> bool:
    suffix = path.suffix.lower()
    if suffix in (".json",):
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            raw = path.read_text(encoding="utf-8", errors="replace")
            path.write_text(scrub_text(raw), encoding="utf-8")
            return True
        scrubbed = scrub_json_obj(data)
        path.write_text(json.dumps(scrubbed, indent=2, ensure_ascii=False), encoding="utf-8")
        return True
    if suffix in (".txt", ".md", ".csv"):
        raw = path.read_text(encoding="utf-8", errors="replace")
        path.write_text(scrub_text(raw), encoding="utf-8")
        return True
    return False


def delete_personal_manuals() -> int:
    text_dir = IA / "manuals" / "text"
    if not text_dir.exists():
        return 0
    n = 0
    for name in DELETE_MANUAL_TEXT:
        p = text_dir / name
        if p.exists():
            p.unlink()
            n += 1
            print(f"  deleted {name}")
    return n


def prune_manual_knowledge() -> int:
    mk = IA / "manuals" / "manual-knowledge.json"
    if not mk.exists():
        return 0
    data = json.loads(mk.read_text(encoding="utf-8"))
    entries = data.get("entries", data) if isinstance(data, dict) else data
    if not isinstance(entries, list):
        return 0
    before = len(entries)
    kept = []
    for e in entries:
        fn = (e.get("fileName") or e.get("filename") or "").lower()
        if any(d.replace(".txt", "").lower() in fn for d in DELETE_MANUAL_TEXT):
            continue
        kept.append(scrub_json_obj(e))
    if isinstance(data, dict) and "entries" in data:
        data["entries"] = kept
    else:
        data = kept
    mk.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    return before - len(kept)


def find_residuals() -> list[tuple[str, str, int]]:
    hits = []
    for path in IA.rglob("*"):
        if not path.is_file():
            continue
        if path.suffix.lower() not in (".json", ".txt", ".md", ".csv"):
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for pat in RESIDUAL_PATTERNS:
            for m in re.finditer(pat, text, re.I):
                if pat == r"\bMayo\b" and "mayonnaise" in text.lower():
                    continue
                # skip Joe Palmas context
                start = max(0, m.start() - 30)
                ctx = text[start : m.end() + 30]
                if JOE_KEEP.search(ctx) and "Palmas" in m.group(0):
                    continue
                hits.append((str(path.relative_to(IA)), pat, m.start()))
    return hits


def main():
    print("=== Scrub ia-agent: [REDACTED MECHANIC] only ===")

    deleted = delete_personal_manuals()
    print(f"Deleted {deleted} personal/non-aviation manual text files")

    pruned = prune_manual_knowledge()
    print(f"Pruned {pruned} manual-knowledge entries")

    count = 0
    for path in sorted(IA.rglob("*")):
        if path.is_file() and process_file(path):
            count += 1
    print(f"Scrubbed {count} files")

    residuals = find_residuals()
    if residuals:
        print(f"\nWARNING: {len(residuals)} residual name hits:")
        seen = set()
        for rel, pat, _ in residuals[:40]:
            key = (rel, pat)
            if key in seen:
                continue
            seen.add(key)
            print(f"  {rel}  [{pat}]")
        sys.exit(1)

    print("\nOK — zero residual other-name patterns in ia-agent")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())