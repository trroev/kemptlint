---
title: No import cycles
description: Why kemptlint bans files that import each other, how to break a cycle, and which Toolchains catch it.
mistake: ['"./odd"', '"./even"']
---

When two files import each other, one of them has to run before the other's exports have a value. If it uses one straight away, the code breaks, and whether that happens can depend on which file was loaded first. The example below gets away with it, because each function is only called later. When two files need each other, put the code in one file, or move what they share to a third.
