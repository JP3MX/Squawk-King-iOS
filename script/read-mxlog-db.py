import sqlite3
import json

db = sqlite3.connect(r"D:\JP3_MXLog_Pro_v2_Updated\troubleshooting.db")
cur = db.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [r[0] for r in cur.fetchall()]
print("TABLES:", tables)
for t in tables:
    print(f"\n=== {t} ===")
    cur.execute(f"PRAGMA table_info({t})")
    cols = [r[1] for r in cur.fetchall()]
    print("cols:", cols)
    cur.execute(f"SELECT * FROM {t} LIMIT 10")
    rows = cur.fetchall()
    for row in rows:
        print(json.dumps(dict(zip(cols, row)), default=str))
db.close()