# ESLint + Prettier: a Rule for each Convention

Research for issue #4. Researched 2026-12-21 against the versions below. Every row in the mapping table was **probed**: a Fixture that breaks only that Convention was linted with the config in [Appendix A](#appendix-a-probe-config), and the expected Rule fired. A clean Fixture (`TItem` generics, `is`-prefixed booleans, `import type`, `Array<T>`, named exports) produced no reports. Where a claim comes from docs rather than the probe, the doc is linked.

## Versions

From the npm registry (`npm view <pkg> version`), 2026-12-21:

| Package | Version | Note |
| --- | --- | --- |
| `eslint` | 10.17.0 | |
| `@eslint/js` | 10.0.1 | `configs`: `all`, `recommended` |
| `typescript-eslint` / `@typescript-eslint/eslint-plugin` | 8.77.0 | peer `typescript >=4.8.4 <6.1.0`, see [TypeScript 7](#surprise-typed-linting-does-not-run-on-typescript-7) |
| `typescript` (used for the probe) | 6.0.3 | `latest` tag is 7.1.2 |
| `eslint-plugin-import-x` | 4.20.4 | peer `eslint ^8.57 \|\| ^9 \|\| ^10` |
| `eslint-import-resolver-typescript` | 4.4.6 | needed so import-x resolves `.ts` imports |
| `eslint-plugin-unicorn` | 81.0.2 | peer `eslint >=10.4` |
| `eslint-plugin-react` | 7.37.5 | peer `eslint ^3 … ^9.7`: **excludes ESLint 10** |
| `eslint-plugin-react-hooks` | 7.1.1 | peer includes `^10.0.0` |
| `@eslint-react/eslint-plugin` | 5.30.9 | peer `eslint *` |
| `eslint-plugin-boundaries` | 7.4.5 | not probed |
| `eslint-plugin-check-file` | 3.3.2 | not probed |
| `prettier` | 3.10.3 | |
| `eslint-config-prettier` | 10.2.0 | |

Plugin peer ranges are from `npm view <pkg> peerDependencies`.

## Mapping table

"Type info" means the Rule needs typed linting (`parserOptions.projectService`), read from each rule's `meta.docs.requiresTypeChecking` and confirmed in its docs.

| Convention | Rule (plugin) | Options | Type info? | In a Baseline? |
| --- | --- | --- | --- | --- |
| no `any` | [`@typescript-eslint/no-explicit-any`](https://typescript-eslint.io/rules/no-explicit-any/) | none | no | `recommended` (and up) |
| no `@ts-ignore` | [`@typescript-eslint/ban-ts-comment`](https://typescript-eslint.io/rules/ban-ts-comment/) | defaults already ban `ts-ignore` and `ts-nocheck` and allow `ts-expect-error` with a description (min length 3; `strict` raises it to 10) | no | `recommended` |
| no `!` | [`@typescript-eslint/no-non-null-assertion`](https://typescript-eslint.io/rules/no-non-null-assertion/) | none | no | `strict` only |
| `type`, not `interface` | [`@typescript-eslint/consistent-type-definitions`](https://typescript-eslint.io/rules/consistent-type-definitions/) | `"type"` (default is `"interface"`) | no | `stylistic`, but with the opposite default |
| `Array<T>` | [`@typescript-eslint/array-type`](https://typescript-eslint.io/rules/array-type/) | `{ default: "generic" }` (default is `"array"`) | no | `stylistic`, opposite default |
| `import type` | [`@typescript-eslint/consistent-type-imports`](https://typescript-eslint.io/rules/consistent-type-imports/) | defaults (`prefer: "type-imports"`, `fixStyle: "separate-type-imports"`); pair with [`no-import-type-side-effects`](https://typescript-eslint.io/rules/no-import-type-side-effects/) if using `verbatimModuleSyntax` | no | none |
| no `enum` | core [`no-restricted-syntax`](https://eslint.org/docs/latest/rules/no-restricted-syntax) | `{ selector: "TSEnumDeclaration", message }` | no | none. typescript-eslint has **no** dedicated no-enum rule (`rules["no-enum"]` is undefined in 8.77.0) |
| no `namespace` | [`@typescript-eslint/no-namespace`](https://typescript-eslint.io/rules/no-namespace/) | defaults (`allowDeclarations: false`, `allowDefinitionFiles: true`) | no | `recommended` |
| no `React.FC` | [`@typescript-eslint/no-restricted-types`](https://typescript-eslint.io/rules/no-restricted-types/) | `{ types: { "React.FC", "FC", "React.FunctionComponent", "FunctionComponent" } }`. Matching is by written name, so the bare `FC` entry is needed for `import type { FC }`, and it would also hit an unrelated local type named `FC` | no | none |
| object args past N params | [`@typescript-eslint/max-params`](https://typescript-eslint.io/rules/max-params/) (extends core [`max-params`](https://eslint.org/docs/latest/rules/max-params), adds `countVoidThis`) | `{ max: N }`. Default `max` is **3**; Biome's `useMaxParams` defaults to 4 (per docs/brief.md) | no | none |
| exhaustive switch | [`@typescript-eslint/switch-exhaustiveness-check`](https://typescript-eslint.io/rules/switch-exhaustiveness-check/) | defaults: `allowDefaultCaseForExhaustiveSwitch: true`, `considerDefaultExhaustiveForUnions: false`, `requireDefaultForNonUnion: false` | **yes** | none |
| unsafe `as` | [`@typescript-eslint/no-unsafe-type-assertion`](https://typescript-eslint.io/rules/no-unsafe-type-assertion/) | none | **yes** | none |
| explicit types (exports only) | [`@typescript-eslint/explicit-module-boundary-types`](https://typescript-eslint.io/rules/explicit-module-boundary-types/) | defaults | no | none |
| explicit types (all functions) | [`@typescript-eslint/explicit-function-return-type`](https://typescript-eslint.io/rules/explicit-function-return-type/) | defaults | no | none |
| no barrel files | [`unicorn/no-barrel-files`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/no-barrel-files.md) | none | no | not in unicorn `recommended` |
| no `export *` | [`import-x/avoid-re-export-all`](https://github.com/un-ts/eslint-plugin-import-x/blob/v4.20.4/docs/rules/avoid-re-export-all.md) | none | no | none |
| kebab-case files | [`unicorn/filename-case`](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/filename-case.md) | `{ case: "kebabCase" }`; also `ignore`, `checkDirectories`, `directoryRoots` | no | unicorn `recommended` |
| feature import boundaries | [`import-x/no-restricted-paths`](https://github.com/un-ts/eslint-plugin-import-x/blob/v4.20.4/docs/rules/no-restricted-paths.md) | one zone per feature: `{ target: "./src/features/<f>", from: "./src/features", except: ["./<f>"] }`. Needs a resolver (`settings["import-x/resolver-next"]: [createTypeScriptImportResolver()]`), else `.ts` imports don't resolve and nothing fires (seen in the probe) | no | none |
| `TItem` generics | [`@typescript-eslint/naming-convention`](https://typescript-eslint.io/rules/naming-convention/) | `{ selector: "typeParameter", format: ["PascalCase"], custom: { regex: "^T[A-Z]", match: true } }`. `prefix: ["T"]` alone is **not** enough: a bare `T` passes, because a name that is empty after trimming the prefix matches every format ([docs](https://typescript-eslint.io/rules/naming-convention/), "Format Options") | no ("only needs type information in specific cases", namely `types`) | none |
| boolean `is`/`has` prefixes | `@typescript-eslint/naming-convention` | `{ selector: ["variable", "parameter"], types: ["boolean"], format: ["PascalCase"], prefix: ["is", "has", "should", "can"] }`. PascalCase because the prefix is trimmed before the format is checked ([docs](https://typescript-eslint.io/rules/naming-convention/), "prefix / suffix") | **yes** (`types` "will require that you lint with type information") | none |
| no default exports | [`import-x/no-default-export`](https://github.com/un-ts/eslint-plugin-import-x/blob/v4.20.4/docs/rules/no-default-export.md) **or** core [`no-restricted-exports`](https://eslint.org/docs/latest/rules/no-restricted-exports) | core: `{ restrictDefaultExports: { direct, named, defaultFrom, namedFrom, namespaceFrom: true } }`. Framework exemptions: a later config object with `files: [...]` turning the rule `off` (probe: `src/app/**/{page,layout}.tsx` exempt and clean) | no | none |
| no console | core [`no-console`](https://eslint.org/docs/latest/rules/no-console) | `{ allow: [...] }` if any | no | none (not in `js.configs.recommended`) |

**Gaps:** none. Every Convention in the brief's table, plus no default exports and no console, has a Rule. Two need care: no `enum` is a selector, not a named rule, and the barrel Convention takes two Rules (whole-file barrels plus `export *` in mixed files).

Choices between equivalent Rules:

- **Default exports: prefer core `no-restricted-exports`.** It needs no plugin, and the probe showed it catches `export default d`. `import-x/no-default-export` reports the same line.
- **Barrels: unicorn vs import-x.** `unicorn/no-barrel-files` flags any file whose top level is only imports and re-exports, even one re-exporting a single module; it is syntax-only and doesn't recognise package entry points ([docs](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/v81.0.2/docs/rules/no-barrel-files.md)). `import-x/avoid-barrel-files` counts exports instead, with `amountOfExportsToConsiderModuleAsBarrel` defaulting to 3 (rule schema in 4.20.4). For "no barrels at all", unicorn's is stricter. Since import-x is already needed for boundaries and `export *`, kemptlint could use import-x alone with the threshold set to 1. That variant was not probed.
- **Feature boundaries: import-x vs [`eslint-plugin-boundaries`](https://www.npmjs.com/package/eslint-plugin-boundaries).** `no-restricted-paths` needs one zone per feature, so `init` would have to list the feature folders, or re-run when one is added. eslint-plugin-boundaries (rules: `element-types`, `dependencies`, `entry-point`, …) classifies files by pattern, which may avoid listing them. It was not probed here, so that is a lead, not a finding.

## What ESLint can enforce that Biome can't

Biome's limits are taken from docs/brief.md; ESLint's capabilities from the probe.

1. **Boolean `is`/`has` prefixes.** The brief lists this as not checkable in Biome (no type info). ESLint checks it with typed `naming-convention` `types: ["boolean"]`. The docs say `boolean` "matches any type assignable to `boolean | null | undefined`" ([docs](https://typescript-eslint.io/rules/naming-convention/)). Probe: `const open: boolean` and parameter `enabled: boolean` flagged, `isOpen` clean.
2. **`TItem` generics without default naming noise.** The brief warns that Biome's `useNamingConvention` applies its default conventions everywhere once enabled. In ESLint, supplying options **replaces** the defaults: with only the two selectors above, `snake_case_value` and `type lower_type` produced no reports (probe).
3. **Explicit types on exports only.** The brief notes Biome's `useExplicitType` covers all functions. `explicit-module-boundary-types` checks only exported functions' arguments and returns (probe: exported `r` flagged, the non-exported `internal` not).
4. **Feature boundaries without a custom plugin.** Biome needs liscet's GritQL plugin; `import-x/no-restricted-paths` does it with config.
5. **Exhaustive switch and unsafe `as`, stable and backed by the type checker.** Both are nursery in Biome (brief). In typescript-eslint they are stable rules that use the TypeScript checker (`requiresTypeChecking: true`). Probe: missing `"b"` case named in the report; `x as string` on `string | number` flagged.
6. **`@ts-expect-error` must carry a description**, by default (`ts-expect-error: "allow-with-description"`, [docs](https://typescript-eslint.io/rules/ban-ts-comment/)).

## Baseline

Rule counts are from the configs as exported by the installed packages (counting rules not set to `off`).

| Config | Rules on | What it implies | Source |
| --- | --- | --- | --- |
| `js.configs.recommended` (`@eslint/js` 10.0.1) | 64 | Core correctness rules. No `no-console`. | package export |
| `tseslint.configs.recommended` | 24 | Is three objects: `base`, `eslint-recommended`, `recommended`. So it already includes `eslintRecommended`, which turns off core rules the TypeScript compiler already checks. "Reports are almost always for a bad practice and/or likely bug." **Stable:** rule changes only in majors. Brings `no-explicit-any`, `ban-ts-comment`, `no-namespace`. | [Shared configs](https://typescript-eslint.io/users/configs) |
| `tseslint.configs.strict` | 32 | `recommended` plus more opinionated rules; adds `no-non-null-assertion` and raises `ban-ts-comment` description length to 10. **Not semver-stable**: "enabled rules and/or their options may change outside of major version updates". Recommended "only if a nontrivial percentage of its developers are highly proficient in TypeScript." | [Shared configs](https://typescript-eslint.io/users/configs) |
| `tseslint.configs.recommendedTypeChecked` | 47 | `recommended` plus typed rules (e.g. `no-unnecessary-type-assertion`, `no-unsafe-enum-comparison`). Needs `parserOptions.projectService`. Stable. | [Shared configs](https://typescript-eslint.io/users/configs) |
| `tseslint.configs.strictTypeChecked` | 76 | `recommended` + `recommended-type-checked` + `strict` + typed strict rules. Not semver-stable. | [Shared configs](https://typescript-eslint.io/users/configs) |
| `tseslint.configs.stylistic` | 17 | Includes `consistent-type-definitions` and `array-type`, but with the defaults kemptlint **opposes** (`interface`, `T[]`). Either skip it or override both. | package export |

The docs suggest `recommended-type-checked` + `stylistic-type-checked` for typed projects ([Shared configs](https://typescript-eslint.io/users/configs), "Projects With Type Checking"). None of the presets enable formatting rules, and the docs recommend Prettier for formatting (same page, "Formatting").

Because three Conventions need type info anyway (exhaustive switch, unsafe `as`, boolean prefixes), the natural Baseline is `js.configs.recommended` + `tseslint.configs.recommendedTypeChecked`. Choosing between it and `strictTypeChecked` means weighing semver stability against `no-non-null-assertion`, which kemptlint claims as its own Rule anyway.

React Baseline (not part of the table, but `init` will want one): `eslint-plugin-react-hooks` 7.1.1 ships `configs.flat.recommended` and `recommended-latest`, which include the React Compiler-derived rules (`purity`, `refs`, `set-state-in-render`, `immutability`, …) next to `rules-of-hooks` and `exhaustive-deps`. **`eslint-plugin-react` 7.37.5 does not declare ESLint 10 support.** Its flat `recommended` + `jsx-runtime` ran in a smoke test (reported `prop-types` and `jsx-key`), but upstream issues are open for "ESLint v10 compatibility" ([#3977](https://github.com/jsx-eslint/eslint-plugin-react/issues/3977)) and a `display-name` crash ([#3970](https://github.com/jsx-eslint/eslint-plugin-react/issues/3970)). `@eslint-react/eslint-plugin` 5.30.9 (peer `eslint *`, presets `recommended-typescript`, `strict-type-checked`, …) is the maintained alternative.

## Prettier options for the formatting Conventions

From [Prettier options](https://prettier.io/docs/options) (source: `docs/options.md` at tag 3.10.3). Defaults confirmed with `prettier.getSupportInfo()`.

| Formatting Convention | Option | Value | Default |
| --- | --- | --- | --- |
| semicolons as-needed | `semi` | `false`: "Only add semicolons at the beginning of lines that may introduce ASI failures." Prettier has no `"as-needed"` value; `false` is the equivalent. | `true` |
| quotes | `singleQuote` (+ `jsxSingleQuote`, which is separate: "JSX quotes ignore this option") | `true` for single | `false` / `false` |
| line width | `printWidth` | N. Prettier warns it is a target, not a hard limit, and recommends ≤ 80 | `80` |
| trailing commas | `trailingComma` | `"all"` \| `"es5"` \| `"none"` | `"all"` (since 3.0) |
| (related) | `quoteProps`, `arrowParens`, `objectWrap` | | `"as-needed"`, `"always"`, `"preserve"` |

Add [`eslint-config-prettier`](https://github.com/prettier/eslint-config-prettier) 10.2.0 last in the config. It only turns rules **off** (416 in this version) "that are unnecessary or might conflict with Prettier". None of the Convention Rules above are on its list (checked against the export). It does disable `curly` and some unicorn rules (`unicorn/no-nested-ternary`, `unicorn/number-literal-case`, `unicorn/empty-brace-spaces`, `unicorn/template-indent`), which matters only if the Baseline includes unicorn `recommended`.

## Surprise: typed linting does not run on TypeScript 7

`typescript` on npm is at **7.1.2** (`latest`). typescript-eslint 8.77.0 declares peer `typescript >=4.8.4 <6.1.0`. With TS 7.1.2 installed, every typed run of ESLint stops immediately with:

```text
typescript-eslint does not support TS 7.0.
Please see https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0 to run typescript-eslint using the TS 6 API.
See also https://github.com/typescript-eslint/typescript-eslint/issues/10940 for tracking typescript-eslint's support for TS >=7.1
```

(reproduced in the probe). `@typescript-eslint/typescript-estree` 8.77.0 declares optional peers `@typescript/native` (an npm alias to `typescript >=7.1.0-…`) and `tsrs`. So a native backend is in progress, and open issues report it is incomplete ([#13407](https://github.com/typescript-eslint/typescript-eslint/issues/13407), [#13360](https://github.com/typescript-eslint/typescript-eslint/issues/13360); tracking [#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940)). Today, the ESLint Toolchain's typed Rules (exhaustive switch, unsafe `as`, boolean prefixes) require the repo to also install TypeScript 6.0.x for the linter. Per the [dependency-versions page](https://typescript-eslint.io/users/dependency-versions), an unsupported TypeScript version is not supported, and issues against it are not accepted.

## Appendix A: probe config

`eslint.config.mjs` used for the probe (TypeScript 6.0.3, all Fixtures under `src/`). It holds only the Convention Rules, no Baseline, so each report traces to one Convention.

```js
import tseslint from 'typescript-eslint'
import importX from 'eslint-plugin-import-x'
import unicorn from 'eslint-plugin-unicorn'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'

export default tseslint.config(
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { '@typescript-eslint': tseslint.plugin, 'import-x': importX, unicorn },
    settings: { 'import-x/resolver-next': [createTypeScriptImportResolver()] },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': ['error', { 'ts-ignore': true }],
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/consistent-type-definitions': ['error', 'type'],
      '@typescript-eslint/array-type': ['error', { default: 'generic' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': ['error', { selector: 'TSEnumDeclaration', message: 'No enums: use an `as const` object.' }],
      '@typescript-eslint/no-namespace': 'error',
      '@typescript-eslint/no-restricted-types': ['error', { types: {
        'React.FC': 'Type props on the function instead.', FC: 'Type props on the function instead.',
        'React.FunctionComponent': 'Type props on the function instead.', FunctionComponent: 'Type props on the function instead.' } }],
      '@typescript-eslint/max-params': ['error', { max: 3 }],
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      'unicorn/no-barrel-files': 'error',
      'import-x/avoid-re-export-all': 'error',
      'unicorn/filename-case': ['error', { case: 'kebabCase' }],
      'import-x/no-restricted-paths': ['error', { zones: [
        { target: './src/features/auth', from: './src/features', except: ['./auth'] },
        { target: './src/features/billing', from: './src/features', except: ['./billing'] },
      ] }],
      '@typescript-eslint/naming-convention': ['error',
        { selector: 'typeParameter', format: ['PascalCase'], custom: { regex: '^T[A-Z]', match: true } },
        { selector: ['variable', 'parameter'], types: ['boolean'], format: ['PascalCase'], prefix: ['is', 'has', 'should', 'can'] },
      ],
      'import-x/no-default-export': 'error',
      'no-restricted-exports': ['error', { restrictDefaultExports: { direct: true, named: true, defaultFrom: true, namedFrom: true, namespaceFrom: true } }],
      'no-console': 'error',
    },
  },
  { files: ['src/app/**/{page,layout}.tsx'], rules: { 'import-x/no-default-export': 'off', 'no-restricted-exports': 'off' } },
)
```

Probe result: one report per Fixture for its Convention (two for `default-export.ts`, one from each of the alternative Rules; two for `any.ts`, because `explicit-module-boundary-types` also rejects an `any` argument). `clean.ts`, `app/page.tsx`, and the files that features import produced none.
