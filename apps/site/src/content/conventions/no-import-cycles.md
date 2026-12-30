---
title: No import cycles
description: Why kemptlint bans files that import each other, how to break a cycle, and which Toolchains catch it.
mistake: ['"./odd"', '"./even"']
---

Files in a cycle can't all load first, so one may use an import before it has a value. Whether it breaks depends on which file is loaded first. This example works, because each function is only called later. Put code that needs each other in one file, or move the shared part to a third.
