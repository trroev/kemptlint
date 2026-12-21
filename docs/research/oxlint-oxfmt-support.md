# oxlint + oxfmt: what they support today, mapped to the conventions

Answers issue #3. Researched 2026-12-21 against **oxlint 1.99.0** and **oxfmt 0.84.0** (both released 2026-12-21, [oxlint_v1.99.0][rel-oxlint], [oxfmt_v0.84.0][rel-oxfmt]), **oxlint-tsgolint 7.1.2000** and **oxlint-plugin-eslint 1.99.0** (npm `latest` tags on that date). oxlint and oxfmt ship weekly, in lockstep ([release list][releases]), so treat anything here as a snapshot.

"Probed" means the rule was run against a fixture in a scratch project with those versions: the violating fixture failed, and a clean fixture produced nothing. The full probe config is in the appendix.

## Convention → oxlint rule

Native rules need nothing installed beyond `oxlint`. Rows marked **TA** need type-aware linting (`oxlint-tsgolint` or `tsrs`, see below). Rows marked **JS** need a JS plugin (alpha, see below). Categories are taken from `oxlint --rules`. None of these rules is in the default `correctness` category, so every one must be turned on explicitly.

| Convention | oxlint rule + options | Category | Status |
| --- | --- | --- | --- |
| no `any` | `typescript/no-explicit-any` (`fixToUnknown`, `ignoreRestArgs`) | restriction | Native, probed |
| no `@ts-ignore` | `typescript/ban-ts-comment` `{ "ts-ignore": true }` (also `ts-expect-error`, `ts-nocheck`, `ts-check`, `minimumDescriptionLength`) | pedantic | Native, probed |
| no `!` | `typescript/no-non-null-assertion` | restriction | Native, probed. typescript-eslint tracking marks it "✅⏳ fix pending" ([#2180][ts-umbrella]) |
| `type`, not `interface` | `typescript/consistent-type-definitions` `["error", "type"]` | style | Native, probed |
| `Array<T>` | `typescript/array-type` `{ "default": "generic" }` (optional `readonly`) | style | Native, probed |
| `import type` | `typescript/consistent-type-imports` (`prefer`, `fixStyle`, `disallowTypeAnnotations`) | style | Native, probed |
| no `enum` | **Gap natively.** Only `oxc/no-const-enum` exists (const enums only). Use **JS** `oxlint-plugin-eslint`'s `no-restricted-syntax` with selector `TSEnumDeclaration` | n/a | JS, probed |
| no `namespace` | `typescript/no-namespace` | restriction | Native, probed |
| no `React.FC` | `typescript/no-restricted-types` `{ "types": { "React.FC": "…", "FC": "…" } }`. Values may be `true`, a message, or `{ message, fixWith, suggest }` | restriction | Native, probed (`React.FC`) |
| object args past N params | `eslint/max-params` `{ "max": N }` (default 3, `countThis`) | style | Native, probed |
| exhaustive switch | `typescript/switch-exhaustiveness-check` (`allowDefaultCaseForExhaustiveSwitch`, `considerDefaultExhaustiveForUnions`, `requireDefaultForNonUnion`, `defaultCaseCommentPattern`) | pedantic | **TA**, probed. Silent without type-aware |
| unsafe `as` | `typescript/no-unsafe-type-assertion` | suspicious | **TA**, probed. Silent without type-aware |
| explicit types | `typescript/explicit-function-return-type` covers every function, return types only. `typescript/explicit-module-boundary-types` covers exported functions, params and returns. Both take `allowExpressions`/`allowTypedFunctionExpressions`/`allowHigherOrderFunctions`/`allowedNames`-style options | restriction | Native, probed |
| no barrel files | `oxc/no-barrel-file` `{ "threshold": 0 }` only flags files with `export *`. Named re-exports (`export { a } from`) are explicitly valid ([rule doc][no-barrel-file]). **Partial**: the equivalent of Biome's `noReExportAll` is covered, its `noBarrelFile` is not. Full coverage needs **JS** `no-restricted-syntax` with `ExportNamedDeclaration[source], ExportAllDeclaration` | restriction | Native partial + JS, both probed |
| kebab-case files | `unicorn/filename-case` `{ "case": "kebabCase" }` (also `cases`, `ignore` regex list, `multipleFileExtensions`) ([rule doc][filename-case]) | style | Native, probed |
| feature import boundaries | `eslint/no-restricted-imports` with `patterns: [{ group, regex, message, importNames, allowTypeImports, … }]`, set per feature through an `overrides` entry (`files: ["src/features/billing/**"]`). There is no native "importer's own feature" capture (no `import/no-restricted-paths` in `oxlint --rules`). So either generate one override per feature, or write a **JS** plugin rule | restriction | Native (per feature), probed |
| `TItem`-style generics | **Gap natively.** `typescript/naming-convention` is not implemented (blank row in [#2180][ts-umbrella]). **JS** `no-restricted-syntax` `TSTypeParameter[name.name!=/^T[A-Z]/]` works | n/a | JS, probed |
| boolean `is`/`has` prefixes | **Gap.** No `naming-convention`, and the JS-plugin route can't do it either, because JS plugins can't be type-aware ([JS plugins docs][js-plugins]) | n/a | Gap |
| no default exports (framework exemptions) | `import/no-default-export`, turned `off` in an override for `app/**/page.tsx`, `layout.tsx`, config files and so on. Alternative: `eslint/no-restricted-exports` `{ restrictDefaultExports: { direct, named, defaultFrom, namedFrom, namespaceFrom } }` (nursery) | restriction | Native, probed (override exemption works) |
| no console | `eslint/no-console` `{ "allow": [...] }` | restriction | Native, probed |

### Probe surprises worth knowing before writing the generator

- **`no-restricted-imports` glob semantics.** `group: ["@/features/*"]` did **not** match `@/features/auth/y`, but `group: ["@/features/**", "!@/features/billing/**"]` did, and negation worked. Generate `**` patterns. (Probed. Whether this differs from ESLint's gitignore-style matching was not checked here.)
- **`regex` patterns use Rust's regex engine.** A lookahead (`(?!billing)`) is rejected at config load: "look-around, including look-ahead and look-behind, is not supported" (probed). JS-plugin selectors (esquery, JS regex) do support lookahead.
- **One diagnostic per import.** The custom `message` shows up as the diagnostic's `help:` line, not its headline (probed).
- **`explicit-function-return-type` and `explicit-module-boundary-types` both fire** on an exported untyped arrow. Pick one: module-boundary matches "explicit types on exports", function-return-type matches Biome's `useExplicitType` "all functions".
- **`typescript/explicit-module-boundary-types` also reports `any` params**, so it overlaps `no-explicit-any` unless `allowArgumentsExplicitlyTypedAsAny` is set.

## Type-aware linting

- **Status: stable since 2026-07-22** ("Type-Aware Linting Stable", tsgolint v7, tracking TypeScript 7.0.2) ([blog][ta-stable]). The docs page still lists caveats: "Rule coverage is incomplete (but very close)" and "Very large codebases may encounter high memory usage" ([type-aware docs][ta-docs]).
- **Coverage:** 60 of typescript-eslint's 62 type-aware rules ([type-aware docs][ta-docs]). The stable post said 59 of 61 ([blog][ta-stable]).
- **Enable:** `--type-aware`, or `options.typeAware: true` in the **root** config only. `--type-check` / `options.typeCheck` also reports `tsc` diagnostics ([type-aware docs][ta-docs]; also the `OxlintOptions` schema in `oxlint/configuration_schema.json`).
- **Two backends.** Install either:
  - `oxlint-tsgolint`, built on the Go port of TypeScript 7.0. oxlint 1.99.0 declares the optional peer `oxlint-tsgolint >=7.0.2008` (`npm/oxlint/package.json`). Latest is 7.1.2000. Versioning reads as `v7.0.2000` = TS 7.0.2, tsgolint patch 0 ([blog][ta-stable]).
  - `tsrs`, a Rust port of TypeScript (7.1.0 on npm, 2026-12-18). oxlint uses it automatically if it's installed. It claims "up to 5x faster than tsgolint … about 70% less memory", implements all 61 rules tsgolint v7.0.2007 has, and calls itself an alternative and drop-in, with no stability label ([tsrs blog][tsrs], [tsrs 7.1 blog][blog-index]).
  - Neither backend needs `typescript` installed ([type-aware docs][ta-docs]).
- **tsconfig constraints:** follows TS 7 rules. `baseUrl` and options deprecated in TS 6 / removed in TS 7 must be migrated first ([type-aware docs][ta-docs]). That's a real constraint for kemptlint `init` on older repos.
- **Monorepos:** dependent packages must be built so their `.d.ts` files exist ([type-aware docs][ta-docs]).

## JS plugins

- **Stability: alpha.** "JS plugins are currently in alpha, and remain under active development" ([JS plugins docs][js-plugins]). The config schema adds: "Note: JS plugins are in alpha and not subject to semver" (`jsPlugins` description in `oxlint/configuration_schema.json` 1.99.0). Alpha was announced 2026-03-11 ([blog][jsp-alpha]). The GitHub milestone "Oxlint JS Plugins Beta" is open with no due date, with 3 open issues: `languageOptions.parser`, `markVariableAsUsed`, and "Milestone 3" ([milestones][milestones]).
- **API:** ESLint v9+ plugin API, "almost all" implemented: visitors, selectors, fixes, options, `SourceCode`/tokens, scope analysis, code-path analysis ([JS plugins docs][js-plugins]). ESLint's built-in rules pass 100% of their 33,006 tests ([blog][jsp-alpha]). **Not supported:** custom parsers and file formats (Vue/Svelte/Angular), and **type-aware custom rules** ([JS plugins docs][js-plugins]).
- **Authoring:** a plain ESLint plugin object works. Oxlint also offers `createOnce` plus `eslintCompatPlugin` from `@oxlint/plugins`, with a `before`/`after` per-file hook, and `RuleTester` from `oxlint/plugins-dev` ([writing JS plugins][jsp-writing]). `@oxlint/plugins` 1.99.0 is on npm.
- **Loading:** `jsPlugins: ["pkg-or-./path", { "name": "alias", "specifier": "…" }]` at the root or per `overrides` entry. Rules are then referenced as `alias/rule` ([JS plugins docs][js-plugins], schema `ExternalPluginEntry`). Native plugin names (`react`, `unicorn`, `typescript`, `import`, …) are reserved, so aliasing is required for clashes ([schema][js-plugins]). TypeScript plugin files need Node ≥22.18 ([schema][js-plugins]). ESLint core rules that oxlint lacks natively, such as `no-restricted-syntax`, come from `oxlint-plugin-eslint` ([blog][jsp-alpha]).
- **Cost:** enabling *any* JS rule makes oxlint deserialize and walk the whole AST in JS, whatever the rule visits ([#28886][i28886], open). One report measures a 1,499-file React app at 0.09 s native vs 1.4 s with a single `no-restricted-syntax` rule, and asks for a native `no-restricted-syntax` ([#31095][i31095], open, triaged P3). Recent releases keep landing "raw transfer" speedups ([v1.98.0][rel-oxlint-98], [v1.99.0][rel-oxlint]).
- **Resolution gotcha for shared configs:** plugin specifiers in an extended config resolve from the *consumer's* `node_modules`. The accepted workaround is `specifier: import.meta.resolve("eslint-plugin-x")` inside the shared config ([#23944][i23944], closed with that workaround).

## `extends`, overrides, nested configs

- **Config files:** `.oxlintrc.json`, `.oxlintrc.jsonc`, `oxlint.config.ts`, `oxlint.config.mts`. One per directory. TS configs need Node v22.18+/v24+ ([config docs][config]).
- **`extends`:** in JSON it's `string[]` of paths, resolved relative to the declaring file. "Package imports are not supported in the `.oxlintrc.json` format." In `oxlint.config.ts` it's `OxlintConfig[]`, so you import a config object from a package and pass it. Merged first to last ([config docs][config]; schema `extends` description).
- **`overrides`:** `files` (required), `excludeFiles`, `rules`, `env`, `globals`, `plugins`, `jsPlugins` (schema `OxlintOverride`). This covers the framework-file exemption for default exports and per-feature import rules.
- **Root-only options:** `typeAware`, `typeCheck`, `reportUnusedDisableDirectives`, `respectEslintDisableDirectives` (schema `OxlintOptions`).
- **`plugins` replaces, it doesn't merge:** "Setting the `plugins` field will overwrite the base set of plugins" (schema `plugins`; [config docs][config]). The generated config must list `typescript`, `unicorn` and `oxc` explicitly when it adds `import`/`react`.
- **Nested configs** are auto-loaded per directory, and `-c` or `--disable-nested-config` turns that off (`oxlint --help`; [config docs][config]).

## Default categories (the oxlint Baseline)

- With no config, oxlint enables the **`correctness`** category ("Code that is outright wrong or useless (default)", `oxlint --help`; "By default, Oxlint enables rules in the `correctness` category", [config docs][config]).
- `oxlint --print-config` on 1.99.0 with no config shows `plugins: ["unicorn", "typescript", "oxc"]` plus the implicit `eslint` set, and `categories: { correctness: "warn" }`. **Defaults are `warn`, not `error`**, so the Baseline needs `categories.correctness: "error"` (or `--deny-warnings`) to fail CI. `oxlint --rules` reports "889 total, 111 enabled".
- Other categories: `suspicious`, `pedantic`, `perf`, `style`, `restriction`, `nursery` (`oxlint --help`). There's no "recommended" preset beyond `correctness`, so the closest thing to Biome's `recommended` is `correctness` (+ maybe `suspicious`).
- With `react` added to `plugins`, `correctness` also turns on 12 React Compiler-powered rules (`react/purity`, `refs`, `set-state-in-render`, `static-components`, …), replacing the old nursery `react/react-compiler` ([React Compiler blog, 2026-08-18][react-compiler]).

## oxfmt

- **Status: beta, 0.x.** "Oxfmt has reached beta" (2026-02-24, [blog][oxfmt-beta]). No stable announcement since ([blog index][blog-index]), and versions are still 0.x (0.84.0). Breaking changes still land weekly, for example 0.84.0 "[BREAKING] Format `.svelte` natively" and 0.83.0 "[BREAKING] Format `.astro` natively" ([0.84.0][rel-oxfmt], [0.83.0][rel-oxfmt-83]).
- **Prettier parity:** "passes 100% of Prettier's JavaScript and TypeScript conformance tests" ([beta blog][oxfmt-beta]). On real-world code "about 99% of files match Prettier's output exactly", and the rest are documented divergences, either correctness fixes or consistency fixes ([formatter docs][fmt]). It follows Prettier 3.10.2 as of 0.83.0 ([0.83.0][rel-oxfmt-83]).
- **Config:** `.oxfmtrc.json`, `.oxfmtrc.jsonc`, `oxfmt.config.ts`, `oxfmt.config.mts`. The nearest file wins (nested), and it reads `.editorconfig` ([fmt config][fmt-config]). **No `extends`:** the team closed the request ([#16394][i16394], 2026-04-07) and said to share config by importing in `oxfmt.config.ts` (or a JSON import `with { type: "json" }`). There's no `extends` key in the 0.84.0 schema.
- **Unsupported:** Prettier plugins in general (Tailwind, packagejson, svelte and astro are built in), `package.json#prettier`, nested `.editorconfig`, `experimentalTernaries` ([unsupported features][fmt-unsupported]; [migrate from Prettier][fmt-migrate]). Built-ins beyond Prettier: `sortImports` (perfectionist-style), `sortTailwindcss`, `sortPackageJson` (**on by default**), `jsdoc` (schema descriptions in `oxfmt/configuration_schema.json`).

### Formatting options vs Prettier and Biome

| Choice | oxfmt (0.84.0) | Prettier | Biome (docs at 2.6.11) |
| --- | --- | --- | --- |
| Semicolons as-needed | `semi: false` (default `true`) | `semi: false` | `javascript.formatter.semicolons: "asNeeded"` (default `"always"`) |
| Quotes | `singleQuote` (default `false`), `jsxSingleQuote` (default `false`) | same names | `quoteStyle` / `jsxQuoteStyle` `"single"`/`"double"` (default `"double"`) |
| Line width | `printWidth` (**default 100**) | `printWidth` (default 80) | `formatter.lineWidth` (default 80) |
| Trailing commas | `trailingComma` `"all"`/`"es5"`/`"none"` (default `"all"`) | `trailingComma` | `trailingCommas` `"all"`/`"es5"`/`"none"` (default `"all"`) |
| Indent | `useTabs` (default `false`), `tabWidth` 2 | same | `formatter.indentStyle` (**default `"tab"`**) |

Sources: oxfmt option descriptions and defaults in `oxfmt/configuration_schema.json` 0.84.0, plus "Default `printWidth` is 100 (Prettier uses 80)" ([migrate from Prettier][fmt-migrate]). Biome values from [Biome configuration reference][biome-config].

Probed with `{ semi: false, singleQuote: true, printWidth: 80, trailingComma: "all" }`: oxfmt printed `;[1, 2].forEach(…)` (Prettier-style ASI guard), single quotes, an 80-column wrap, and a trailing comma on a broken object. So every formatting choice maps directly onto all three formatters, **as long as kemptlint always writes width and indent explicitly**, because the three disagree on those defaults (oxfmt 100 vs 80, Biome tabs vs spaces).

## Announced or imminent

- **JS plugins beta:** open milestone, no date ([milestones][milestones]). The docs aim at "100% of ESLint's plugin API surface over the next few months" ([JS plugins docs][js-plugins]). Custom-format support (Svelte/Vue/Angular) was promised "later this year" in March ([blog][jsp-alpha]). `createOnce` "isn't [faster] … But it _will be soon_" ([writing JS plugins][jsp-writing]).
- **tsrs as the type-aware backend:** 7.1 shipped 2026-12-18. The team plans to "continue to improve compatibility and stability" ([tsrs blog][tsrs]). It isn't stated to replace tsgolint.
- **oxfmt stable:** "continuing to improve Oxfmt towards a stable release". Planned: Prettier plugin support (#15665, still open), better xxx-in-js formatting, performance ([beta blog][oxfmt-beta]; [milestones][milestones]). Native MDX formatter is open in "Oxfmt Q3" (#24608). No date.
- **Native `no-restricted-syntax`:** requested ([#31095][i31095]) but triaged P3. An earlier native-esquery proposal was closed in favour of JS plugins. Don't count on it.
- **`typescript/naming-convention`:** listed as not done in the typescript-eslint umbrella ([#2180][ts-umbrella]), with no announcement.

## Implications for the canonical rule list

- 15 of 19 conventions have a native oxlint rule. 2 need type-aware (exhaustive switch, unsafe `as`). Biome has the same two only as nursery rules without type info.
- **No enum** and **`TItem` generics** need the JS `no-restricted-syntax`, which is alpha and costs a whole-AST JS walk. **Named-re-export barrels** are only partly covered natively. **Boolean prefixes** are a Gap here too.
- **Feature boundaries** can be generated natively as one override per feature directory, so `init` has to enumerate features or emit a JS rule.
- kemptlint should ship `oxlint.config.ts`/`oxfmt.config.ts`, not JSON, if it wants a package-backed shared config. JSON `extends` can't name a package, and oxfmt has no `extends` at all.

## Appendix: probe config (oxlint 1.99.0, oxlint-tsgolint 7.1.2000, oxlint-plugin-eslint 1.99.0)

```json
{
  "plugins": ["typescript", "unicorn", "oxc", "import", "react", "eslint"],
  "jsPlugins": [{ "name": "eslint-js", "specifier": "oxlint-plugin-eslint" }],
  "categories": { "correctness": "off" },
  "options": { "typeAware": true },
  "rules": {
    "typescript/no-explicit-any": "error",
    "typescript/ban-ts-comment": ["error", { "ts-ignore": true }],
    "typescript/no-non-null-assertion": "error",
    "typescript/consistent-type-definitions": ["error", "type"],
    "typescript/array-type": ["error", { "default": "generic" }],
    "typescript/consistent-type-imports": "error",
    "typescript/no-namespace": "error",
    "typescript/no-restricted-types": ["error", { "types": { "React.FC": "Use a plain function", "FC": "Use a plain function" } }],
    "eslint/max-params": ["error", { "max": 3 }],
    "typescript/switch-exhaustiveness-check": "error",
    "typescript/no-unsafe-type-assertion": "error",
    "typescript/explicit-function-return-type": "error",
    "typescript/explicit-module-boundary-types": "error",
    "oxc/no-barrel-file": ["error", { "threshold": 0 }],
    "unicorn/filename-case": ["error", { "case": "kebabCase" }],
    "import/no-default-export": "error",
    "eslint/no-console": "error",
    "eslint-js/no-restricted-syntax": ["error",
      { "selector": "TSEnumDeclaration", "message": "No enums" },
      { "selector": "ExportNamedDeclaration[source], ExportAllDeclaration", "message": "No re-exports" },
      { "selector": "TSTypeParameter[name.name!=/^T[A-Z]/]", "message": "Type params are TPascal" }]
  },
  "overrides": [
    { "files": ["src/features/billing/**"], "rules": { "eslint/no-restricted-imports": ["error", { "patterns": [{ "group": ["@/features/**", "!@/features/billing/**"], "message": "No cross-feature imports" }, { "regex": "^\\.\\./", "message": "No reaching out of the feature" }] }] } },
    { "files": ["app/**/page.tsx", "app/**/layout.tsx"], "rules": { "import/no-default-export": "off" } }
  ]
}
```

[releases]: https://github.com/oxc-project/oxc/releases
[rel-oxlint]: https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.99.0
[rel-oxlint-98]: https://github.com/oxc-project/oxc/releases/tag/oxlint_v1.98.0
[rel-oxfmt]: https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.84.0
[rel-oxfmt-83]: https://github.com/oxc-project/oxc/releases/tag/oxfmt_v0.83.0
[ts-umbrella]: https://github.com/oxc-project/oxc/issues/2180
[no-barrel-file]: https://oxc.rs/docs/guide/usage/linter/rules/oxc/no-barrel-file.html
[filename-case]: https://oxc.rs/docs/guide/usage/linter/rules/unicorn/filename-case.html
[js-plugins]: https://oxc.rs/docs/guide/usage/linter/js-plugins.html
[jsp-writing]: https://oxc.rs/docs/guide/usage/linter/writing-js-plugins.html
[jsp-alpha]: https://oxc.rs/blog/2026-03-11-oxlint-js-plugins-alpha
[ta-docs]: https://oxc.rs/docs/guide/usage/linter/type-aware.html
[ta-stable]: https://oxc.rs/blog/2026-07-22-type-aware-linting-stable
[tsrs]: https://oxc.rs/blog/2026-11-17-faster-type-aware-linting-with-tsrs
[blog-index]: https://oxc.rs/blog/
[react-compiler]: https://oxc.rs/blog/2026-08-18-react-compiler-support
[config]: https://oxc.rs/docs/guide/usage/linter/config.html
[oxfmt-beta]: https://oxc.rs/blog/2026-02-24-oxfmt-beta
[fmt]: https://oxc.rs/docs/guide/usage/formatter.html
[fmt-config]: https://oxc.rs/docs/guide/usage/formatter/config.html
[fmt-migrate]: https://oxc.rs/docs/guide/usage/formatter/migrate-from-prettier.html
[fmt-unsupported]: https://oxc.rs/docs/guide/usage/formatter/unsupported-features.html
[biome-config]: https://biomejs.dev/reference/configuration/
[milestones]: https://github.com/oxc-project/oxc/milestones
[i16394]: https://github.com/oxc-project/oxc/issues/16394
[i23944]: https://github.com/oxc-project/oxc/issues/23944
[i28886]: https://github.com/oxc-project/oxc/issues/28886
[i31095]: https://github.com/oxc-project/oxc/issues/31095
