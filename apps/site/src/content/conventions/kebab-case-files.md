---
title: File names are kebab-case
description: Why kemptlint wants file names in kebab-case, and the Rule that catches others in each Toolchain.
mistake: userName.ts
---

macOS and Windows usually ignore case in file names, Linux usually doesn't. An import with the wrong case can work on a laptop and fail in CI. All-lowercase names leave no case to get wrong, and hyphens keep the words apart.
