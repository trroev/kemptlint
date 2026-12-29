---
"kemptlint": patch
---

`init` now reads `pnpm-workspace.yaml` with a YAML parser, so it no longer misses packages listed with an anchor, an alias, a `#` inside quotes, or other valid YAML it used to misread. If the file is invalid, `init` stops before changing anything and says why, where it used to skip packages without a word. This adds the `yaml` package as a dependency (about 1.3 MB installed).
