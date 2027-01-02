---
title: Trailing commas in multi-line lists, except function arguments and parameters
description: "Why kemptlint ends multi-line arrays and objects with a comma, but not function arguments, and the setting for it in each Toolchain."
mistake: ["born: 1815", "lastName: string,", '"born Augusta Ada Byron",']
---

With a comma after the last item, adding another changes one line in the diff instead of two. That helps in arrays, objects, imports and exports, which tend to grow. Function arguments and parameters rarely do, so there the extra comma is only noise.
