---
"kemptlint": patch
---

`init` now stops before changing anything if a `package.json` is invalid, and names the file, where it used to crash with a stack trace. It also reads a `package.json` that starts with a byte order mark.
