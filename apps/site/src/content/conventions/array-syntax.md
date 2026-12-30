---
title: "`T[]`, not `Array<T>`"
description: Why kemptlint writes array types as `T[]`, and the Rule that catches `Array<T>` in each Toolchain.
fixture: simple.ts
mistake: Array<string>
---

`T[]` and `Array<T>` mean the same, so this only picks one. `T[]` is shorter, and it's what the TypeScript handbook shows first. Read-only arrays are `readonly T[]`. Not everyone agrees: Google's style guide switches to `Array<T>` for complex element types.
