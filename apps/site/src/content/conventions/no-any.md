---
title: No `any`
description: Why kemptlint bans `any` in TypeScript, and the Rule that catches it in each Toolchain.
mistake: any
---

`any` switches the type checker off, and it spreads: whatever you read from an `any` value is `any` too. A mistake can then go unreported far from where it started. When you don't know a type, say so with `unknown`. It accepts every value, but you have to check one before you use it.
