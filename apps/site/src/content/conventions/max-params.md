---
title: At most 3 parameters
description: "Why kemptlint allows at most three parameters, what to write instead, and the Rule that counts them in each Toolchain."
mistake: "children: number"
---

In `book("Oslo", "Rome", 2, 1)`, you can't tell what the `2` and the `1` are. Swap them and TypeScript doesn't notice, because both are numbers. With an object, every value has its name beside it, and the order doesn't matter. Three is the limit because some functions read well with three, such as `clamp(value, min, max)`. When two are easy to mix up, use an object there too. Lint can't judge that, so it's up to you.
