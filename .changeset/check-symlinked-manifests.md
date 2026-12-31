---
"kemptlint": patch
---

`init` now stops before changing anything if it would remove a config key from a symlinked `package.json` whose target has uncommitted changes, because git couldn't restore it.
