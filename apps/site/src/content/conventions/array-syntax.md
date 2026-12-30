---
title: "`T[]`, not `Array<T>`"
description: Why kemptlint writes array types as `T[]`, and the Rule that catches `Array<T>` in each Toolchain.
fixture: simple.ts
mistake: Array<string>
---

`Array<T>` and `T[]` are the same type, so using both only makes a reader look for a difference that isn't there. `T[]` is shorter, and it's the one the TypeScript handbook teaches first. It works for every element type: put a union in parentheses, as in `(string | undefined)[]`. When an array shouldn't change, write `readonly T[]`.
