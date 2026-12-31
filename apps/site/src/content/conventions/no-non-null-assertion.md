---
title: No non-null assertions (`!`)
description: Why kemptlint bans TypeScript's `!`, what to do instead, and the Rule that catches it in each Toolchain.
mistake: "!"
---

A `!` tells TypeScript that a value is there, but nothing checks it. When you're wrong, you only find out when the code runs, and sometimes far from the `!`. Check the value first, or give it a fallback with `??`. When it really can be missing, let the type say so, as the example does.
