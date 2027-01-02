---
title: "Imports are grouped and sorted: types, React and Next, packages, local code"
description: "Why kemptlint groups and sorts imports, in which order, and what sorts them in each Toolchain."
mistake: 'import { useState } from "react"'
---

When imports are always in the same order, you know where to look for one, and nobody has to decide where a new one goes. Types come first, then React and Next, then Node's own modules and other packages, and your own files last. A blank line separates the groups. You don't have to sort them by hand, because every Toolchain can do it for you.
