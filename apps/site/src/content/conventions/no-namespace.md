---
title: No `namespace`
description: Why kemptlint bans `namespace` in TypeScript, what to use instead, and the Rule that catches it in each Toolchain.
mistake: namespace Colors
---

A `namespace` is from before JavaScript had modules, and a file now does the same job. Like an `enum`, it compiles to an object when there are values in it, so Node can't run the file by just stripping its types. Put the code in a file of its own and export what others need. The rest stays private, and every import shows where a name comes from.
