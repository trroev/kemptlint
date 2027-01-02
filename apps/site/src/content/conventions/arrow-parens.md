---
title: Parentheses around every arrow function's parameters
description: "Why kemptlint puts parentheses around a single arrow function parameter, and the setting for it in each Toolchain."
mistake: "value =>"
---

A single parameter can do without parentheses, but not once you give it a type or a default, or add a second one. If they're always there, you never have to add them, and every arrow function looks the same.
