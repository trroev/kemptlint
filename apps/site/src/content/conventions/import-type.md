---
title: "`import type` for types"
description: Why kemptlint imports types with `import type`, and the Rule that catches a plain import in each Toolchain.
mistake: import { Stats }
---

A plain import of a type looks just like an import of a value, and a tool that compiles one file at a time can't tell them apart. When Node runs TypeScript directly, it keeps the import, and the file fails to load because the other module has no value by that name. `import type` leaves no doubt: it's always removed before the code runs.
