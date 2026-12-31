---
title: No `namespace`
description: Why kemptlint bans `namespace` in TypeScript, what to use instead, and the Rule that catches it in each Toolchain.
mistake: namespace Colors
---

TypeScript had namespaces before JavaScript had modules. Now a file does the same job: its names stay private until you export them, and an import shows where each one comes from. Like an `enum`, a `namespace` with values in it compiles to an object, so Node can't run the file by just stripping its types.
