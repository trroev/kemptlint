---
title: No default exports, except where a framework needs one
description: "Why kemptlint bans default exports, what to write instead, and the Rule that catches them in each Toolchain."
mistake: "export default"
---

A default export has no fixed name, so every file that imports it picks its own. The same function can be `formatDate` in one file and `dateFormat` in the next, and a search for one misses the other. A named export keeps its name unless someone changes it on purpose with `as`. Some tools only look for a default export, so config files and stories may have one. So may Next's own files, such as pages and layouts, when you use kemptlint's Next Rules.
