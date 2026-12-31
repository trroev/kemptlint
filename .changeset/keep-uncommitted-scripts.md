---
"kemptlint": patch
---

`init` now stops before changing anything if it would overwrite a `lint` or `format` script that isn't committed, because git couldn't restore it.
