"""usage: build.py <liscet biome.json> <out dir>: write the two kemptlint configs."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../liscet-ultracite"))
from jsonc import load
orig, out = load(sys.argv[1]), sys.argv[2]
# Exactly what `kemptlint init` writes in a Next repo with a .gitignore.
init = {
    "$schema": "./node_modules/@biomejs/biome/configuration_schema.json",
    "vcs": {"clientKind": "git", "enabled": True, "useIgnoreFile": True},
    "extends": ["kemptlint/biome", "kemptlint/biome/next"],
}
# Plus what liscet would carry over: its own settings, and the Tailwind parser
# it got from ultracite. Rules kemptlint decides (array syntax, type, default
# exports, console) are left to kemptlint.
kept = {
    **init,
    "files": {"includes": ["**", *orig["files"]["includes"]]},
    "plugins": orig["plugins"],
    "markdown": orig["markdown"],
    "css": {"parser": {"tailwindDirectives": True}},
    "overrides": orig["overrides"],
}
for name, config in {"init": init, "kemptlint": kept}.items():
    with open(f"{out}/{name}.biome.json", "w") as f:
        json.dump(config, f, indent=2, ensure_ascii=False)
        f.write("\n")
