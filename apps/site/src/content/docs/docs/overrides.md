---
title: Overrides
description: How to change a rule or the import order in your own config, for each Toolchain.
---

Your config extends kemptlint, so you change a rule in your own file. What wins, and what you have to repeat, depends on the Toolchain.

## Biome

Anything you set in `biome.json` wins over kemptlint, except for its [array plugin](/docs/biome/#arrays). To turn a group of library rules on or off, see [Library rules](/docs/library-rules/).

To give your own packages their own import group, restate the whole list, because Biome replaces it:

```json
{
  "extends": ["kemptlint/biome"],
  "assist": {
    "actions": {
      "source": {
        "organizeImports": {
          "level": "on",
          "options": {
            "groups": [
              { "type": true },
              ":BLANK_LINE:",
              ["react", "react/**", "next", "next/**"],
              ":BLANK_LINE:",
              [":NODE:", ":PACKAGE:", "!@repo/**"],
              ":BLANK_LINE:",
              ["@repo/**"],
              ":BLANK_LINE:",
              [":ALIAS:", ":PATH:"]
            ]
          }
        }
      }
    }
  }
}
```

## oxlint + oxfmt

Rules you set in `oxlint.config.ts` win over kemptlint, except the return type rule. It only covers `.ts` files, so changing it takes an override too:

```ts
export default {
  extends: [kemptlint],
  ignorePatterns: ["**/node_modules"],
  options: { typeAware: true },
  overrides: [
    {
      files: ["**/*.ts"],
      rules: { "typescript/explicit-module-boundary-types": "off" },
    },
  ],
  rules: { "eslint/no-console": "off" },
}
```

`eslint/no-restricted-globals` is how `__dirname` is banned. If you set that rule yourself, include `__dirname` and `__filename`, because your list replaces this one. The rule also flags `__dirname` in a CommonJS package's `.js` files; `.cjs` and `.cts` files are exempt.

To give your own packages their own import group, extend the list in `oxfmt.config.ts`:

```ts
import kemptlint from "kemptlint/oxfmt"

const { sortImports } = kemptlint

export default {
  ...kemptlint,
  sortImports: {
    ...sortImports,
    customGroups: [
      ...sortImports.customGroups,
      {
        elementNamePattern: ["@repo/**"],
        groupName: "repo",
        modifiers: ["value" as const],
      },
    ],
    groups: sortImports.groups.flatMap((group) =>
      group === "value-external" ? [group, "repo"] : [group]
    ),
  },
}
```

## ESLint + Prettier

Entries after `...kemptlint` win, except that the return type rule covers only `.ts` files, so changing it needs `files: ["**/*.ts"]`:

```js
export default [
  ...kemptlint,
  { rules: { "no-console": "off" } },
  {
    files: ["**/*.ts"],
    rules: { "@typescript-eslint/explicit-module-boundary-types": "off" },
  },
]
```

Some rules hold several Conventions, and setting one yourself replaces them all:

- **`no-restricted-syntax`** holds no `enum`, no evolving types and no async client components.
- **`@typescript-eslint/naming-convention`** holds generic names and boolean names.
- **`no-restricted-globals`** holds no `__dirname` or `__filename`. `.cjs` and `.cts` files are exempt.

To give your own packages their own import group, extend the list. `format` follows it too:

```js
import { includeIgnoreFile } from "eslint/config"
import kemptlint from "kemptlint/eslint"

const rule = "perfectionist/sort-imports"
const [level, options] = kemptlint.find(({ rules }) => rules?.[rule]).rules[
  rule
]

export default [
  includeIgnoreFile(`${import.meta.dirname}/.gitignore`),
  ...kemptlint,
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: {
      [rule]: [
        level,
        {
          ...options,
          customGroups: [
            ...options.customGroups,
            {
              elementNamePattern: ["^@repo/"],
              groupName: "repo",
              modifiers: ["value"],
            },
          ],
          groups: options.groups.flatMap((group) =>
            group === "value-external" ? [group, "repo"] : [group]
          ),
        },
      ],
    },
  },
]
```
