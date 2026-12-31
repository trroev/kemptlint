# kemptlint

Lint and format conventions for TypeScript and React, installed into any repo.

Works with Biome, oxlint + oxfmt, or ESLint + Prettier, all held to the same fixtures.

## Install

```sh
npx kemptlint init
```

It asks for a toolchain, installs it, writes a small config that extends kemptlint, adds `lint` and `format` scripts, extends the shared tsconfig and copies `CODING_STANDARDS.md`. If the repo already has a linter or formatter, it lists the config it would delete and asks first. It only deletes files that git can restore.

Every prompt has a flag, for scripts and CI:

```sh
npx kemptlint init --toolchain biome --yes
```

Run `npx kemptlint --help` for the rest. Running `init` again adds only what's missing.

Needs Node 22.18 or newer. Tested on Linux in CI and on macOS by hand. Windows is untested.

## Biome

Needs Biome `>=2.6.10 <2.7.0`. `init` writes this `biome.json`:

```json
{
  "extends": ["kemptlint/biome", "kemptlint/biome/next"]
}
```

`kemptlint/biome/next` turns on Biome's Next rules and allows default exports in the files Next requires them in. Leave it out in other repos. In a monorepo it reaches every package, so one that isn't a Next app, such as a package of emails that need `<img>`, needs an override.

If the repo has a `.gitignore`, the config also tells Biome to skip the files it lists.

Warnings must fail the run, so lint with `biome check --error-on-warnings`. Biome's own recommended rules stay on at their default severities, on top of the conventions below. The one exception is `noUselessSwitchCase`, which is off: see [`switch`](#switch).

### Library rules

Biome groups some recommended rules by library, in what it calls domains. It turns a group on when it reads a supported version of the library in the `package.json` nearest to a file. It can't read `catalog:`, `workspace:`, `npm:`, a URL or path, or a tag such as `latest`, and it doesn't say so: the rules just never run. So kemptlint turns them on itself:

- **React and test**: always on. The test rules cover Jest, Vitest, Mocha, Ava and `node:test`.
- **Next**: on with `kemptlint/biome/next`.
- **Playwright and Turborepo**: `init` adds the group to `biome.json` if any package lists `@playwright/test` or `turbo`, whatever the version. Biome would miss even a readable version that's only in the root `package.json`, where Turborepo usually is.

In a repo that doesn't use React, the React rules can misfire, for example on a function named `use…` that isn't a hook. Turn them off in `biome.json`:

```json
{
  "extends": ["kemptlint/biome"],
  "linter": { "domains": { "react": "none" } }
}
```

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

#### Drizzle, Tailwind and TanStack Query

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

### Tailwind CSS

`kemptlint/biome` lets Biome parse Tailwind v4's CSS syntax, such as `@theme`, `@utility` and `@apply`. Without it, Biome reports those as errors. It's always on, because it doesn't change how plain CSS is checked or formatted. To turn it off, set `css.parser.tailwindDirectives` to `false` in `biome.json`.

### Markdown front matter

`kemptlint/biome` tells Biome to recognise front matter, the `---` block at the start of some Markdown files. Biome doesn't by default, and formats it as ordinary text.

kemptlint 0.1.0 didn't set this, so its `format` damaged front matter: a single line became a heading, and YAML lists lost their indentation. Updating stops that, but doesn't repair those files. Restore them from git, then run `format` again.

### Arrays

Biome's own rule for `T[]`, not `Array<T>`, skips some element types, such as unions, objects and functions. `kemptlint/biome` adds a GritQL plugin that catches those. Your own `plugins` still run beside it.

Biome has no setting that turns off a plugin from a config you extend, and turning off `style/useConsistentArrayType` leaves the plugin on. To ignore it on one line, put a comment above it:

```ts
// biome-ignore lint/plugin/array-syntax: matches the library's own types
export type Names = Array<string | undefined>
```

For a whole file, put `// biome-ignore-all lint/plugin/array-syntax: reason` at the top.

`biome check --write --unsafe` rewrites these arrays. It deletes comments inside the brackets, which is why the fix isn't a safe one. Check any `ReadonlyArray<string>[]` by hand first: Biome's own fix turns it into `readonly string[][]`, which makes the outer array readonly instead of the inner one.

### `React.FC`

Biome's own rule for no `React.FC` catches `FC` and `FunctionComponent` only when they're imported by name. `kemptlint/biome` adds a GritQL plugin that catches `React.FC` and `React.FunctionComponent`. Turning off `style/noRestrictedTypes` leaves the plugin on too. To ignore it on one line, put a comment above it:

```tsx
// biome-ignore lint/plugin/no-react-fc: the library expects this type
export const Title: React.FC = () => <h1>Title</h1>
```

### `switch`

Biome doesn't follow everything TypeScript knows about a value. After a type guard function or an `in` check, it can ask for a case that can't happen, and adding that case is a type error. Ignore the rule there instead:

```ts
// biome-ignore lint/nursery/useExhaustiveSwitchCases: the type guard above rules out "c"
switch (kind) {
```

`noUselessSwitchCase` is off, because it removes cases that the convention for `switch` requires. If your `biome.json` turns it on, or sets a level for the whole `complexity` group, `biome check --write --unsafe` can run forever. To prevent that, leave the rule off. If you set a level for the group, add an entry to `overrides` with `"includes": ["**"]` that sets `noUselessSwitchCase` to `"off"`.

### Overrides

Anything you set in `biome.json` wins over kemptlint, except for its plugins for [arrays](#arrays) and [`React.FC`](#reactfc). To give your own packages their own import group, restate the whole list, because Biome replaces it:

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

Needs oxlint `>=1.99.0 <1.101.0`, oxlint-tsgolint `>=7.1.2000 <7.2.0` and oxfmt `>=0.84.0 <0.86.0`. oxlint and oxfmt release a new minor nearly every week, and kemptlint supports only the ones it was tested on, so stay on the versions `init` installs until kemptlint moves.

`init` writes two files. `oxlint.config.ts`:

```ts
import kemptlint from "kemptlint/oxlint"
import next from "kemptlint/oxlint/next"

export default {
  extends: [kemptlint, next],
  ignorePatterns: ["**/node_modules"],
  options: { typeAware: true },
}
```

And `oxfmt.config.ts`:

```ts
export { default } from "kemptlint/oxfmt"
```

Both end in `.mts` instead unless `package.json` says `"type": "module"`. With `"commonjs"`, Node can't load a `.ts` config, and with no type it prints a `MODULE_TYPELESS_PACKAGE_JSON` warning on every run. If 0.1.0 wrote you `.ts` configs, rename them to `.mts` to stop the warning.

- `kemptlint/oxlint/next` turns on oxlint's Next rules and allows default exports in the files Next requires them in. Leave it out in other repos.
- `ignorePatterns` and `typeAware` have to be in your own file. oxlint drops an extended config's `ignorePatterns`, and documents `typeAware` as root-only. Without `typeAware`, the conventions marked as needing type information are silently off.

Lint with `oxlint --deny-warnings && oxfmt --check`. oxlint's default rules (its `correctness` category) stay on as warnings, which must fail the run. The same category is on for React, accessibility, imports, promises and tests (Vitest and Jest).

`format` runs `oxfmt`, which sorts import statements but not the names inside the braces. `oxlint --fix` sorts those, along with every other fix it has.

### Type information

Type-aware rules follow TypeScript 7, whichever version the repo itself uses. If a tsconfig has an option TypeScript 7 removed, such as `baseUrl` or `"moduleResolution": "node"`, lint fails with "Invalid tsconfig" and those rules don't run. `init` lists the ones it finds and how to fix them. In a monorepo, build the packages first, so that their `.d.ts` files exist.

### Overrides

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

Needs ESLint 10.4 or newer, Prettier 3.10.3 or newer, and TypeScript 6 (see [TypeScript](#typescript)). `init` installs those and every plugin, because a repo has to list them itself.

It writes two files. `eslint.config.js`:

```js
import { includeIgnoreFile } from "eslint/config"
import kemptlint from "kemptlint/eslint"
import next from "kemptlint/eslint/next"

export default [
  includeIgnoreFile(`${import.meta.dirname}/.gitignore`),
  ...kemptlint,
  ...next,
]
```

And `prettier.config.js`:

```js
export { default } from "kemptlint/prettier"
```

Both end in `.mjs` instead unless `package.json` says `"type": "module"`.

- `kemptlint/eslint/next` turns on Next's recommended rules and allows default exports in the files Next requires them in. It needs `@next/eslint-plugin-next`. Leave it out in other repos.
- `includeIgnoreFile` makes ESLint skip what git ignores. It's left out if there's no `.gitignore`.

Lint with `eslint --max-warnings=0 . && prettier --check .`. The recommended rules of ESLint, typescript-eslint, `@eslint-react`, `react-hooks` and Next stay on at their own severities, on top of the conventions below. Warnings must fail the run. There are no test rules.

`format` first runs ESLint with `kemptlint/eslint/imports`, which is your own config with everything but import order turned off, then Prettier. The path to that file assumes a `node_modules` folder, so it doesn't work with Yarn Plug'n'Play. `kemptlint/prettier` leaves `pnpm-lock.yaml` and `bun.lock` alone.

### TypeScript

Many of the rules need type information, and typescript-eslint doesn't support TypeScript 7 yet. In a TypeScript 7 repo, `init` asks to install 6 beside it, under the names Microsoft documents. `tsc` stays on 7:

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

Without a terminal, pass `--typescript-6` to allow it. A repo already on TypeScript 6 or older needs no change.

- **`es2026`** as a `lib` or `target` makes lint fail on every file, because TypeScript 6 doesn't know it. Use `es2025` or `esnext`. `init` lists where it finds it.
- **Every TypeScript file has to be in a `tsconfig.json`**, or lint fails on it with "was not found by the project service". Folders that start with a dot need naming: add `".storybook/*"` to `include`. For a few loose files, such as `vitest.config.ts`, list them in `eslint.config.js`:

  ```js
  export default [
    ...kemptlint,
    {
      files: ["**/*.ts"],
      languageOptions: {
        parserOptions: {
          projectService: { allowDefaultProject: ["vitest.config.ts"] },
        },
      },
    },
  ]
  ```

- **JavaScript files** are linted without type information, so they don't need a tsconfig. The conventions marked as needing it are off there.

### Overrides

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

Some rules hold several conventions, and setting one yourself replaces them all:

| Rule                                   | Conventions                                                   |
| -------------------------------------- | ------------------------------------------------------------- |
| `no-restricted-syntax`                 | No `enum`, no evolving types, no async client components      |
| `@typescript-eslint/naming-convention` | Generic names, boolean names                                  |
| `no-restricted-globals`                | No `__dirname` or `__filename` (`.cjs` and `.cts` are exempt) |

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

## Coverage

Each convention has a fixture that breaks only that convention. A tick means the toolchain's default config fails on it, on every supported version. A gap means it doesn't, so `init` adds a line about it to `CODING_STANDARDS.md` for reviewers.

<!-- coverage:start -->

| Convention                                                                        | Biome                                                                | oxlint + oxfmt                                        | ESLint + Prettier |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------- | ----------------- |
| No `any`                                                                          | ✓                                                                    | ✓                                                     | ✓                 |
| No `@ts-ignore`                                                                   | ✓                                                                    | ✓                                                     | ✓                 |
| No non-null assertions (`!`)                                                      | ✓                                                                    | ✓                                                     | ✓                 |
| `type`, not `interface`                                                           | ✓                                                                    | ✓                                                     | ✓                 |
| `T[]`, not `Array<T>`                                                             | ✓ <sup>1</sup>                                                       | ✓                                                     | ✓                 |
| `import type` for types                                                           | ✓                                                                    | ✓                                                     | ✓                 |
| No `enum`                                                                         | ✓                                                                    | **Gap**: only a JS plugin can, and those are in alpha | ✓                 |
| No `namespace`                                                                    | ✓                                                                    | ✓                                                     | ✓                 |
| No `React.FC`                                                                     | ✓ <sup>2</sup>                                                       | ✓                                                     | ✓                 |
| A `switch` over a union handles every case                                        | ✓ <sup>3</sup>                                                       | ✓ <sup>4</sup>                                        | ✓ <sup>5</sup>    |
| No unsafe `as`                                                                    | ✓ <sup>3, 6</sup>                                                    | ✓ <sup>4</sup>                                        | ✓ <sup>5</sup>    |
| Exported functions in `.ts` files declare their return type                       | **Gap**: its only rule covers every function, not just exported ones | ✓                                                     | ✓                 |
| Generics are named `T` or `TName`                                                 | ✓                                                                    | **Gap**: only a JS plugin can, and those are in alpha | ✓                 |
| Booleans read as questions (`isOpen`, `hasError`)                                 | **Gap**: needs type information                                      | **Gap**: no rule for it                               | ✓ <sup>5</sup>    |
| No default exports, except where a framework needs one                            | ✓                                                                    | ✓                                                     | ✓                 |
| No `export *`                                                                     | ✓                                                                    | ✓                                                     | ✓                 |
| Imports are grouped and sorted: types, React and Next, packages, local code       | ✓                                                                    | ✓                                                     | ✓                 |
| Named imports are sorted                                                          | ✓                                                                    | ✓ <sup>7</sup>                                        | ✓                 |
| File names are kebab-case                                                         | ✓                                                                    | ✓                                                     | ✓                 |
| At most 3 parameters                                                              | ✓                                                                    | ✓                                                     | ✓                 |
| No `console`                                                                      | ✓                                                                    | ✓                                                     | ✓                 |
| No semicolons                                                                     | ✓                                                                    | ✓                                                     | ✓                 |
| Double quotes, in JSX too                                                         | ✓                                                                    | ✓                                                     | ✓                 |
| 80 columns                                                                        | ✓                                                                    | ✓                                                     | ✓                 |
| 2-space indent                                                                    | ✓                                                                    | ✓                                                     | ✓                 |
| LF line endings                                                                   | ✓                                                                    | ✓                                                     | ✓                 |
| Parentheses around every arrow function's parameters                              | ✓                                                                    | ✓                                                     | ✓                 |
| Trailing commas in multi-line lists, except function arguments and parameters     | ✓                                                                    | ✓                                                     | ✓                 |
| Every promise is awaited or handled                                               | ✓ <sup>3</sup>                                                       | ✓ <sup>4</sup>                                        | ✓ <sup>5</sup>    |
| No `.then()` nested in another `.then()`                                          | ✓                                                                    | ✓                                                     | ✓                 |
| Throw only `Error` objects                                                        | ✓                                                                    | ✓ <sup>4</sup>                                        | ✓ <sup>5</sup>    |
| An error thrown from a `catch` passes on its `cause`                              | ✓                                                                    | ✓                                                     | ✓                 |
| Every `Error` has a message                                                       | ✓                                                                    | ✓                                                     | ✓                 |
| No expressions whose result is unused                                             | ✓                                                                    | ✓                                                     | ✓                 |
| No comparisons or fallbacks that always go the same way                           | ✓                                                                    | ✓                                                     | ✓                 |
| No checks the types show are unnecessary                                          | ✓                                                                    | ✓ <sup>4, 8</sup>                                     | ✓ <sup>5</sup>    |
| No `new` whose result is unused                                                   | ✓                                                                    | ✓                                                     | ✓                 |
| No variables that are read but never assigned                                     | ✓                                                                    | ✓                                                     | ✓                 |
| No variables whose type changes as they are assigned                              | ✓                                                                    | **Gap**: no rule for it                               | ✓                 |
| No variables that shadow an outer one                                             | ✓                                                                    | ✓                                                     | ✓                 |
| No reassigned parameters                                                          | ✓                                                                    | ✓                                                     | ✓                 |
| No `var`                                                                          | ✓                                                                    | ✓                                                     | ✓                 |
| No import cycles                                                                  | ✓                                                                    | ✓                                                     | ✓                 |
| Every imported package is in `package.json`                                       | ✓                                                                    | **Gap**: no rule for it                               | ✓                 |
| No package listed twice in `package.json`                                         | ✓                                                                    | **Gap**: it doesn't lint `package.json`               | ✓                 |
| `import.meta.dirname`, not `__dirname`                                            | ✓                                                                    | ✓                                                     | ✓                 |
| No components defined inside components                                           | ✓                                                                    | ✓                                                     | ✓                 |
| No `count && <Item />` that can render `0`                                        | ✓                                                                    | **Gap**: no rule for it                               | ✓ <sup>5</sup>    |
| No assignments to props                                                           | ✓ <sup>3</sup>                                                       | ✓                                                     | ✓                 |
| No stray `$` before a JSX expression                                              | ✓                                                                    | **Gap**: no rule for it                               | ✓                 |
| No attributes React doesn't know                                                  | ✓                                                                    | ✓                                                     | ✓                 |
| Components and hooks follow the Rules of React, as the React Compiler checks them | ✓ <sup>3</sup>                                                       | ✓                                                     | ✓                 |
| No async client components                                                        | ✓                                                                    | **Gap**: its rule only checks default exports         | ✓                 |
| No event handlers on elements that aren't interactive                             | ✓                                                                    | ✓                                                     | ✓                 |
| Every `iframe` has a `sandbox`                                                    | ✓                                                                    | ✓                                                     | ✓                 |
| Braces around every block                                                         | ✓                                                                    | ✓                                                     | ✓                 |
| No nested ternaries                                                               | ✓                                                                    | ✓                                                     | ✓                 |

1. Partly a GritQL plugin, for element types that Biome's rule skips, such as unions. Biome can't turn it off, but `// biome-ignore lint/plugin/array-syntax: reason` works on one line.
2. Partly a GritQL plugin, for `React.FC` and `React.FunctionComponent`, which Biome's rule misses. Biome can't turn it off, but `// biome-ignore lint/plugin/no-react-fc: reason` works on one line.
3. Relies on a Biome nursery rule, which can change between minor versions, so kemptlint supports only the minors it was tested on.
4. Needs type information, so oxlint runs with `oxlint-tsgolint` and follows TypeScript 7's tsconfig rules.
5. Needs type information, so it runs on TypeScript files only, and needs TypeScript 6 installed. TypeScript 7 can stay for `tsc`.
6. Broader than the convention: it also flags safe widening, such as `string` to `string | number`.
7. oxfmt doesn't sort these. `oxlint --fix` does, and `format` doesn't.
8. Relies on an oxlint nursery rule, so kemptlint supports only the minors it was tested on.

<!-- coverage:end -->

## Shared tsconfig

`kemptlint/tsconfig` turns on five strictness flags. It's optional, works with every toolchain and needs TypeScript 5.8 or newer.

```json
{
  "extends": "kemptlint/tsconfig"
}
```

| Flag                       | What it rejects                                                             |
| -------------------------- | --------------------------------------------------------------------------- |
| `strict`                   | Unchecked `null`, implicit `any` and the rest of TypeScript's strict family |
| `noUncheckedIndexedAccess` | Using `items[0]` as if it can't be `undefined`                              |
| `verbatimModuleSyntax`     | Importing a type without `import type`                                      |
| `erasableSyntaxOnly`       | `enum`, `namespace` with values, and constructor parameter properties       |
| `noImplicitOverride`       | Overriding a method without `override`                                      |

`verbatimModuleSyntax` doesn't work in CommonJS packages, so `init` skips the tsconfig there. A library can also turn on `isolatedDeclarations` itself, which makes it declare the types of its exports.

## Versioning

A change is breaking if updating kemptlint, and nothing else, could make a passing repo fail lint or need an edit: a new convention, a stricter option, or any formatting change. New findings from updating the linter itself don't count. Until 1.0, breaking changes bump the minor version.
