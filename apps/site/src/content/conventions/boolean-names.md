---
title: Booleans read as questions (`isOpen`, `hasError`)
description: Why kemptlint names booleans like `isOpen` and `hasError`, and which Toolchains check it.
mistake: "open: boolean"
---

`open` could be a function, a date or a yes-or-no value, and you have to look it up to know. `isOpen` says it's the last, and `if (isOpen)` reads like a sentence. Start the name with a word such as `is`, `has`, `can` or `should`. A name that someone else chose, such as the `loading` you destructure from a library's hook, can stay as it is.
