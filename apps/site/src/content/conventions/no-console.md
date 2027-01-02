---
title: No `console`
description: "Why kemptlint bans `console`, what to do instead, and the Rule that catches it in each Toolchain."
mistake: "console.log"
---

Most `console.log` calls are there to debug something and were never meant to stay. Left in, they bury the messages that matter, and in a browser anyone can read them. Delete them when you're done. For messages you do want to keep, use a logger, so that there's one place to decide what gets logged and where it goes. In a command-line tool, printing is the point, so turn the Rule off for the files that do it.
