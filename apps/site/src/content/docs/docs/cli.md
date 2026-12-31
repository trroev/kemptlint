---
title: CLI flags
description: Every flag that kemptlint init takes, and what happens without a terminal.
---

`init` is the only command. Run it in the root of the repo:

```sh
npx kemptlint init --toolchain biome --yes
```

## Answer its questions

- **`--toolchain`** takes `biome`, `oxlint` or `eslint`. It's the one question with no default.
- **`--yes`**, or `-y`, accepts the default for every other question, except the two below.
- **`--replace`** replaces existing lint and format config without asking. It still stops if git can't restore the config it would delete. Commit `package.json` first, because it can overwrite your `lint` and `format` scripts without that check. Custom rules and ignore lists aren't carried over.
- **`--typescript-6`** lets `init` install [TypeScript 6 beside 7](/docs/eslint-prettier/#typescript) without asking. Only ESLint needs it.

## Choose what it adds

- **`--next`** and **`--no-next`** add or leave out the Next rules, which also allow default exports where Next needs them. By default they're on if a `package.json` lists `next`. In a repo that already uses kemptlint, `init` prints the line to add instead of editing your config.
- **`--no-tsconfig`** doesn't extend the [Shared tsconfig](/docs/tsconfig/).
- **`--no-standards`** doesn't copy [`CODING_STANDARDS.md`](/docs/coding-standards/).
- **`--no-install`** prints the install command instead of running it. It still writes the config and everything else.

## Without a terminal

In CI or a script, `init` can't ask, so it takes the defaults, even without `--yes`. It stops without changing anything, and names the flag to pass, when:

- there's no `--toolchain`
- there's config to replace, and no `--replace`
- ESLint needs TypeScript 6 beside 7, and there's no `--typescript-6`. With `--no-install` it doesn't stop, because it only prints the command.

## Help and version

- **`--help`**, or `-h`, lists the flags.
- **`--version`**, or `-v`, prints kemptlint's version.
