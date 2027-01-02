---
title: No `export *`
description: "Why kemptlint bans `export *`, what to write instead, and the Rule that catches it in each Toolchain."
mistake: "export *"
---

`export *` doesn't say what it exports, so you have to open the other file to find out. Whatever someone adds there later is exported here too, whether they meant it or not. List the names instead. The list shows what other files can use, and it only grows when you add to it.
