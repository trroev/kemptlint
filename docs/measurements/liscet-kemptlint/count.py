"""usage: count.py <run.json>...: diagnostics by rule."""
import json, sys
from collections import Counter
for path in sys.argv[1:]:
    run = json.load(open(path))
    print(f"== {path}", {k: run["summary"][k] for k in ("errors", "warnings", "infos", "diagnosticsNotPrinted")})
    for (rule, severity), n in Counter((d["category"], d["severity"]) for d in run["diagnostics"]).most_common():
        print(f"{n:5} {severity:8} {rule}")
