"""usage: lost.py <liscet clone> <liscet biome.json> <kemptlint dist/biome.json> <out.json>: rules ultracite turns on that kemptlint doesn't."""
import json, os, sys
from collections import Counter, defaultdict
old = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../liscet-ultracite")
sys.path.insert(0, old)
from jsonc import load
clone, liscet, kempt, out = sys.argv[1:]
R = json.load(open(f"{old}/biome-rules.json"))

def explicit(*configs):
    levels = {}
    for config in configs:
        for group, rules in config["linter"]["rules"].items():
            if isinstance(rules, dict):
                for rule, value in rules.items():
                    level = value if isinstance(value, str) else value.get("level")
                    if level is not None or f"{group}/{rule}" not in levels:
                        levels[f"{group}/{rule}"] = level
    return levels

def turned_on(levels, domains=()):
    return {
        rule for rule, meta in R.items()
        if (levels[rule] != "off" if levels.get(rule)
            else meta["recommended"] or set(meta["domainRecommended"]) & set(domains))
    }

ultra = [load(f"{clone}/node_modules/ultracite/config/biome/{p}/biome.jsonc") for p in ("core", "react", "next")]
u = explicit(*ultra, load(liscet))
k = explicit(load(kempt))
before = turned_on(u)
result = {"ultracite_domains": [c["linter"].get("domains") for c in ultra], "ultracite_on": len(before)}
for name, domains in {"as_built": (), "with_domains": ("react", "next", "test")}.items():
    on = turned_on(k, domains)
    lost = defaultdict(list)
    for rule in sorted(before - on):
        lost[rule.split("/")[0]].append(rule.split("/")[1])
    info = sorted(r for r in before & on if u.get(r) == "error" and r not in k and R[r]["severity"] == "info")
    warn = sorted(r for r in before & on if u.get(r) == "error" and r not in k and R[r]["severity"] == "warn")
    result[name] = {"on": len(on), "lost_total": len(before - on), "lost": lost, "gained": sorted(on - before), "info_never_fails": info, "warn_fails_with_flag": len(warn)}
json.dump(result, open(out, "w"), indent=1)
for name in ("as_built", "with_domains"):
    r = result[name]
    print(name, "on", r["on"], "lost", r["lost_total"], {g: len(v) for g, v in r["lost"].items()}, "gained", r["gained"], "info", len(r["info_never_fails"]), "warn", r["warn_fails_with_flag"])
a, b = ({f"{g}/{x}" for g, v in result[n]["lost"].items() for x in v} for n in ("as_built", "with_domains"))
print("ultracite on", len(before), "domains", result["ultracite_domains"])
print("lost only because the domains are off:", sorted(a - b))
for g, v in result["with_domains"]["lost"].items(): print(g, ", ".join(v))
print("info:", ", ".join(result["as_built"]["info_never_fails"]))
