# kemptlint

Lint and format conventions for TypeScript and React, installed into any repo.

Not yet published. Biome is built. oxlint + oxfmt and ESLint + Prettier are coming, held to the same fixtures.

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

Needs Node 22.18 or newer. Tested on macOS so far. Windows is untested.

## Biome

Needs Biome `>=2.6.10 <2.7.0`. `init` writes this `biome.json`:

```json
{
  "extends": ["kemptlint/biome", "kemptlint/biome/next"]
}
```

`kemptlint/biome/next` allows default exports in the files Next requires them in. Leave it out in other repos.

If the repo has a `.gitignore`, the config also tells Biome to skip the files it lists.

Warnings must fail the run, so lint with `biome check --error-on-warnings`. Biome's own recommended rules stay on at their default severities, on top of the conventions below.

### Overrides

Anything you set in `biome.json` wins over kemptlint. To give your own packages their own import group, restate the whole list, because Biome replaces it:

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

## Coverage

Each convention has a fixture that breaks only that convention. A tick means the toolchain's default config fails on it, on every supported version. A gap means it doesn't, so `init` adds a line about it to `CODING_STANDARDS.md` for reviewers.

<!-- coverage:start -->

| Convention                                                                        | Biome                                                                |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| No `any`                                                                          | ✓                                                                    |
| No `@ts-ignore`                                                                   | ✓                                                                    |
| No non-null assertions (`!`)                                                      | ✓                                                                    |
| `type`, not `interface`                                                           | ✓                                                                    |
| `T[]`, not `Array<T>`                                                             | ✓                                                                    |
| `import type` for types                                                           | ✓                                                                    |
| No `enum`                                                                         | ✓                                                                    |
| No `namespace`                                                                    | ✓                                                                    |
| No `React.FC`                                                                     | ✓                                                                    |
| A `switch` over a union handles every case                                        | ✓ <sup>1</sup>                                                       |
| No unsafe `as`                                                                    | ✓ <sup>1, 2</sup>                                                    |
| Exported functions in `.ts` files declare their return type                       | **Gap**: its only rule covers every function, not just exported ones |
| Generics are named `T` or `TName`                                                 | ✓                                                                    |
| Booleans read as questions (`isOpen`, `hasError`)                                 | **Gap**: needs type information                                      |
| No default exports, except where a framework needs one                            | ✓                                                                    |
| No `export *`                                                                     | ✓                                                                    |
| Imports are grouped and sorted: types, React and Next, packages, local code       | ✓                                                                    |
| Named imports are sorted                                                          | ✓                                                                    |
| File names are kebab-case                                                         | ✓                                                                    |
| At most 3 parameters                                                              | ✓                                                                    |
| No `console`                                                                      | ✓                                                                    |
| No semicolons                                                                     | ✓                                                                    |
| Double quotes, in JSX too                                                         | ✓                                                                    |
| 80 columns                                                                        | ✓                                                                    |
| 2-space indent                                                                    | ✓                                                                    |
| LF line endings                                                                   | ✓                                                                    |
| Parentheses around every arrow function's parameters                              | ✓                                                                    |
| Trailing commas wherever they are allowed                                         | ✓                                                                    |
| Every promise is awaited or handled                                               | ✓ <sup>1</sup>                                                       |
| No `.then()` nested in another `.then()`                                          | ✓                                                                    |
| Throw only `Error` objects                                                        | ✓                                                                    |
| An error thrown from a `catch` passes on its `cause`                              | ✓                                                                    |
| Every `Error` has a message                                                       | ✓                                                                    |
| No expressions whose result is unused                                             | ✓                                                                    |
| No comparisons or fallbacks that always go the same way                           | ✓                                                                    |
| No checks the types show are unnecessary                                          | ✓                                                                    |
| No `new` whose result is unused                                                   | ✓                                                                    |
| No variables that are read but never assigned                                     | ✓                                                                    |
| No variables whose type changes as they are assigned                              | ✓                                                                    |
| No variables that shadow an outer one                                             | ✓                                                                    |
| No reassigned parameters                                                          | ✓                                                                    |
| No `var`                                                                          | ✓                                                                    |
| No import cycles                                                                  | ✓                                                                    |
| Every imported package is in `package.json`                                       | ✓                                                                    |
| No package listed twice in `package.json`                                         | ✓                                                                    |
| `import.meta.dirname`, not `__dirname`                                            | ✓                                                                    |
| No components defined inside components                                           | ✓                                                                    |
| No `count && <Item />` that can render `0`                                        | ✓                                                                    |
| No assignments to props                                                           | ✓ <sup>1</sup>                                                       |
| No stray `$` before a JSX expression                                              | ✓                                                                    |
| No attributes React doesn't know                                                  | ✓                                                                    |
| Components and hooks follow the Rules of React, as the React Compiler checks them | ✓ <sup>1</sup>                                                       |
| No async client components                                                        | ✓                                                                    |
| No event handlers on elements that aren't interactive                             | ✓                                                                    |
| Every `iframe` has a `sandbox`                                                    | ✓                                                                    |
| Braces around every block                                                         | ✓                                                                    |
| No nested ternaries                                                               | ✓                                                                    |

1. Relies on a Biome nursery rule, which can change between minor versions, so kemptlint supports only the minors it was tested on.
2. Broader than the convention: it also flags safe widening, such as `string` to `string | number`.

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
