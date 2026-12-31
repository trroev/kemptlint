# What the Biome config sets beyond the conventions

Biome's defaults break or silently skip things in ordinary repos, so `biomeConfigs` in `packages/kemptlint/src/generate.ts` and `init` set more than the Canonical rule list asks for:

- **`tailwindDirectives`** is on for everyone. Biome can't parse Tailwind v4's CSS without it, and it changes nothing in plain CSS.
- **`frontmatter`** is on. Without it, Biome formats front matter as Markdown, which breaks it.
- **Plugins use `resolutionKind: "config"`**. Otherwise Biome looks for them in the repo that extends the config.
- **The React and test domains are named.** Biome turns a domain on itself only when it can read the library's version, so never in a repo that uses `catalog:`.
- **`noUselessSwitchCase` is off.** It removes a `case` that shares the `default`, which `exhaustive-switch` requires. With both on, `biome check --write --unsafe` adds and removes that `case` forever. A repo that sets a level for the whole `complexity` group turns it back on, so the docs warn about that.
- **`init` writes only the Playwright and Turborepo domains** (`biome-domains.ts`). kemptlint's own configs turn on React, test and Next, and the Drizzle, Tailwind and TanStack Query groups report nothing on their own. It looks at every package, because Biome reads only the `package.json` nearest to a file and misses a library listed at the root.
- **`init` sets `useIgnoreFile` only if there is a `.gitignore`**, because Biome fails when told to read one that isn't there.
- **`format` is `biome check --write --linter-enabled=false`**. It has to cover formatting and import order together, and nothing else.
