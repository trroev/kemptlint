---
"kemptlint": patch
---

`init` names the oxlint and oxfmt configs `.mts` unless `package.json` says `"type": "module"`. In a repo with no type, Node printed a warning about them on every run. If you have that warning, rename `oxlint.config.ts` and `oxfmt.config.ts` to `.mts`.
