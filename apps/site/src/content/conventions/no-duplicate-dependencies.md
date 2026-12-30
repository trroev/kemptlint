---
title: No package listed twice in `package.json`
description: Why kemptlint bans listing a package twice in `package.json`, and which Toolchains catch it.
mistake: ['"react": "^19.0.0"', '"react": "^19.0.0"']
---

When a package is listed twice, the package manager decides which entry counts, and they don't all agree. With React in both groups, npm goes by `devDependencies` and leaves it out of a production install, while pnpm goes by `dependencies` and keeps it. List a package once: in `dependencies` when your code needs it at run time, and in `devDependencies` when only your tools do.
