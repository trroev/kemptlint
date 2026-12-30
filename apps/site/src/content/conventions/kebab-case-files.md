---
title: File names are kebab-case
description: Why kemptlint wants file names in kebab-case, and the Rule that catches others in each Toolchain.
mistake: userName.ts
---

`userName.ts` and `username.ts` are usually the same file on macOS and Windows, but two different files on Linux. An import with the wrong case can then work on your laptop and fail in CI. A name in all lowercase leaves no case to get wrong, and hyphens keep the words apart.
