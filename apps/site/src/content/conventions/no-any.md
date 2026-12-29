---
title: No `any`
description: Why kemptlint bans `any` in TypeScript, and the Rule that catches it in each Toolchain.
mistake: any
---

`any` switches the type checker off, and not only where it's written. It spreads to whatever the value touches, so a mistake somewhere else goes unreported. When a type really isn't known, use `unknown`: it accepts the same values, but makes you check them before use.
