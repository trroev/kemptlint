---
"kemptlint": patch
---

`init` now stops before changing anything and names the file and field if `workspaces`, `scripts` or `packageManager` has the wrong type in `package.json`. It also checks the scripts in each workspace package.
