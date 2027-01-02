---
title: No semicolons
description: "Why kemptlint leaves out semicolons, when you still need one, and the setting for it in each Toolchain."
mistake: ";"
---

JavaScript ends nearly every statement without them, so they're only more to read. The main exception is a line that starts with `(` or `[`, which would carry on from the line above. Put a `;` in front of it, and the formatter leaves it there.
