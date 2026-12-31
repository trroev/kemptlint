---
title: "`import type` for types"
description: Why kemptlint imports types with `import type`, and the Rule that catches a plain import in each Toolchain.
mistake: import { Stats }
---

`import type` says that an import is only there for the type checker, so it's always removed from the code that runs. Without it, a tool that handles one file at a time can't tell whether a name is a type. When Node runs TypeScript directly, it keeps the plain import, and the file fails to load if the other module only has a type by that name.
