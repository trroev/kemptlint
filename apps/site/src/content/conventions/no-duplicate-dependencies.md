---
title: No package listed twice in `package.json`
description: Why kemptlint bans listing a package twice in `package.json`, and which Toolchains catch it.
mistake: ['"react": "^19.0.0"', '"react": "^19.0.0"']
---

Package managers don't agree on which entry counts. With React in both groups, npm uses the one in `devDependencies` and leaves it out of a production install; pnpm uses the one in `dependencies`. List it once, where it's needed.
