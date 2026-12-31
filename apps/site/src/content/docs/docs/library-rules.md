---
title: Library rules
description: Which of Biome's rules for React, Next, tests and other libraries are on, and how to change that.
---

This page is for [Biome](/docs/biome/). The pages on [oxlint + oxfmt](/docs/oxlint-oxfmt/#linting-and-formatting) and [ESLint + Prettier](/docs/eslint-prettier/#linting-and-formatting) say which library rules those turn on.

## What's on

Biome groups some recommended rules by library, in what it calls domains. It turns a group on when it reads a supported version of the library in the `package.json` nearest to a file. It can't read `catalog:`, `workspace:`, `npm:`, a URL or path, or a tag such as `latest`, and it doesn't say so: the rules just never run. So kemptlint turns them on itself:

- **React and test**: always on. The test rules cover Jest, Vitest, Mocha, Ava and `node:test`.
- **Next**: on with `kemptlint/biome/next`.
- **Playwright and Turborepo**: `init` adds the group to `biome.json` if any package lists `@playwright/test` or `turbo`, whatever the version. Biome would miss even a readable version that's only in the root `package.json`, where Turborepo usually is.

## Without React

In a repo that doesn't use React, the React rules can misfire, for example on a function named `use…` that isn't a hook. Turn them off in `biome.json`:

```json
{
  "extends": ["kemptlint/biome"],
  "linter": { "domains": { "react": "none" } }
}
```

That turns off the group, but not the React rules kemptlint sets by name. One of those, `useReactCompiler`, misfires on the same functions, so set `linter.rules.nursery.useReactCompiler` to `"off"` too.

## Playwright and Turborepo

If you add Playwright or Turborepo later, run `init` again to see what's missing, or set the group yourself: `playwright` or `turborepo`. `init` never changes a group you've set, even to `"none"`.

```json
{
  "extends": ["kemptlint/biome"],
  "linter": { "domains": { "turborepo": "recommended" } }
}
```

The Turborepo rule, `noUndeclaredEnvVars`, reports environment variables that `turbo.json` doesn't declare. It also flags Vite's built-in `import.meta.env.MODE`, which doesn't need declaring. Allow it by name:

```json
{
  "linter": {
    "rules": {
      "suspicious": {
        "noUndeclaredEnvVars": {
          "level": "warn",
          "options": { "allowedEnvVars": ["MODE"] }
        }
      }
    }
  }
}
```

## Drizzle, Tailwind and TanStack Query

`init` leaves these groups out, because in Biome 2.6 they report nothing on their own. All the Tailwind and TanStack Query rules are still nursery rules, which `recommended` leaves off. The Drizzle rules need the name of your database object. Turn on the rules you want by name, which works without the group:

```json
{
  "extends": ["kemptlint/biome"],
  "linter": {
    "rules": {
      "nursery": {
        "noTailwindConflictingClasses": "error",
        "noTanstackQueryVoidQueryFn": "error"
      },
      "suspicious": {
        "noDrizzleDeleteWithoutWhere": {
          "level": "error",
          "options": { "drizzleObjectName": ["db"] }
        },
        "noDrizzleUpdateWithoutWhere": {
          "level": "error",
          "options": { "drizzleObjectName": ["db"] }
        }
      }
    }
  }
}
```

Biome lists every rule for [Drizzle](https://biomejs.dev/linter/domains/#drizzle), [Tailwind](https://biomejs.dev/linter/domains/#tailwind) and [TanStack Query](https://biomejs.dev/linter/domains/#tanstackquery).
