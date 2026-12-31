---
title: No non-null assertions (`!`)
description: Why kemptlint bans TypeScript's `!`, what to do instead, and the Rule that catches it in each Toolchain.
mistake: "!"
---

A `!` tells TypeScript that a value isn't `null` or `undefined`, but nothing checks that it's true. When it isn't, the code carries on with a missing value and can break somewhere else. Check for the value first, give it a fallback with `??`, or let the type say that it can be missing, as the example does.
