# TypeScript and React conventions across sources: agreed, contested, outdated

Research for issue #5. Checked 2026-12-21. This file checks every Convention in `docs/brief.md`'s convention table, and every Judgement call in its `CODING_STANDARDS.md` section, against current primary sources. Everything under **Recommendation** is a recommendation only. The owner decides in the later grilling ticket.

## Sources and how they were weighed

The research went to primary sources first:

- The TypeScript handbook and release notes, and the TS team wiki.
- typescript-eslint rule docs. Config membership was read from source at `v8.77.0`, the current `latest`.
- Biome rule docs (Biome 2.6.x) and ESLint and oxlint rule docs.
- react.dev, including the `eslint-plugin-react-hooks` reference.
- Total TypeScript (Matt Pocock) and Google's TypeScript style guide.
- Testing Library docs and the OWASP cheat sheets.
- TkDodo's blog, the Atlassian engineering blog, Feature-Sliced Design (FSD) and the Vite and Next.js docs.

mkosir's guide and bulletproof-react count as two sources among many.

**About bulletproof-react.** Its last commit is 2026-05-14, which added a link to a resource. The last real change to the docs that matter here (`project-structure.md`) was 2024-11. Its reference app still runs React 18.3, ESLint 8, `eslint-plugin-react-hooks` 4.6 and Vite 5. Today's versions are React 19.3, `eslint-plugin-react-hooks` 7.1 and Vite 8. Its *principles* mostly agree with react.dev, TkDodo and OWASP. Its *code and tooling* are one React major and three Vite majors behind. ([repo](https://github.com/alan2207/bulletproof-react), [project-structure.md](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md))

**About the TS team's "coding guidelines".** The wiki page says "Use `undefined`. Do not use null." It also says "THIS PAGE PROBABLY DOES NOT PERTAIN TO YOU… NOT a prescriptive guideline for the TypeScript community." Don't cite it as community guidance. ([wiki](https://github.com/microsoft/TypeScript/wiki/Coding-guidelines))

**Which typescript-eslint shared config turns each rule on** (from `packages/eslint-plugin/src/configs/flat/*.ts`):

| Config | Rules relevant here |
| --- | --- |
| `recommended` | `no-explicit-any`, `ban-ts-comment`, `no-namespace` |
| `strict` (adds) | `no-non-null-assertion`, `prefer-literal-enum-member`, `ban-ts-comment` with a minimum description length of 10 |
| `stylistic` | `array-type` (default `array`), `consistent-type-definitions` (default `interface`), `consistent-type-assertions` |
| no shared config | `explicit-function-return-type`, `explicit-module-boundary-types`, `naming-convention`, `consistent-type-imports`, `no-unsafe-type-assertion`, `switch-exhaustiveness-check`, `strict-boolean-expressions` |

`strict` is "not considered 'stable' under Semantic Versioning" ([configs](https://typescript-eslint.io/users/configs/)).

## Summary table

| # | Item | Verdict | Recommendation in one line |
| --- | --- | --- | --- |
| 1 | no `any` | agreed | keep |
| 2 | no `@ts-ignore` | agreed | keep; require a description on `@ts-expect-error` |
| 3 | no `!` | agreed | keep |
| 4 | `type`, not `interface` | **contested** | keep `type`, knowing it is the minority default |
| 5 | `Array<T>` | **contested** | switch to `T[]`, or keep `Array<T>` knowing it is mkosir-only |
| 6 | `import type` | agreed | keep; add tsconfig `verbatimModuleSyntax` |
| 7 | no `enum` / `namespace` | agreed (Google dissents on enum) | keep; add `erasableSyntaxOnly` and `noParameterProperties` |
| 8 | no `React.FC` | agreed; old rationale **outdated** | keep, with the rationale updated |
| 9 | object args past N params | **contested** (threshold) | lint `max: 3`; the judgement call covers 2+ |
| 10 | exhaustive switch | agreed | keep; prefer it over ts-pattern (see 21) |
| 11 | unsafe `as` | agreed | keep (nursery in Biome) |
| 12 | explicit return types | **contested** (scope) | exported functions only; don't adopt Biome `useExplicitType` |
| 13 | no barrel files | **contested** | ban barrels in app code, allow package entry points |
| 14 | kebab-case files | contested, low stakes | keep |
| 15 | feature import boundaries | **contested** | default ban, escape by moving code to shared, no `@x` |
| 16 | `T`-prefixed generics | **contested** | allow a bare `T`, or `TName` |
| 17 | boolean `is`/`has` | agreed as a convention, not lintable in Biome | judgement call |
| 18 | invalid states unrepresentable | agreed | keep |
| 19 | `null` vs `undefined` | **contested** | keep as a judgement call, cited correctly |
| 20 | `as const satisfies` | agreed | keep |
| 21 | ts-pattern for 3+ cases | **contested** | drop as a standard; native switch plus the exhaustiveness rule |
| 22a | custom hooks return objects | **contested** (mkosir only) | soften |
| 22b | `initialX` for seed props | agreed; react.dev also allows `default` | widen to `initialX`/`defaultX` |
| 23 | required props in feature components | agreed in spirit | keep |
| 24 | state categories | agreed | keep |
| 25 | features don't import each other | **contested** | see 15 |
| 26 | error boundaries per route/feature | agreed | keep; defer to framework conventions |
| 27 | tokens in HttpOnly cookies | agreed | keep |
| 28 | test conventions | partly **contested** | keep query priority; make `should … when` optional |
| 29 | fix loose types at source; generated types for services | agreed | keep |

---

## Convention table (lint)

### 1. No `any`: agreed

- **typescript-eslint:** `no-explicit-any` is in `recommended` ([rule](https://typescript-eslint.io/rules/no-explicit-any/)).
- **Biome:** `noExplicitAny` is recommended.
- **Google:** "`any` is dangerous… Use the built-in type `unknown`" ([tsguide](https://google.github.io/styleguide/tsguide.html)).
- **mkosir:** "must not be used" ([guide](https://mkosir.github.io/typescript-style-guide/)).

**Recommendation:** keep.

### 2. No `@ts-ignore`: agreed

- **typescript-eslint:** `ban-ts-comment` (in `recommended`) bans `ts-ignore` and `ts-nocheck`. It allows `ts-expect-error` only with a description of at least 3 characters, or at least 10 in `strict` ([rule](https://typescript-eslint.io/rules/ban-ts-comment/)).
- **Biome:** `noTsIgnore` is recommended.
- **mkosir:** same as typescript-eslint.
- **Google** is stricter: "Do not use `@ts-ignore` nor the variants `@ts-expect-error` or `@ts-nocheck`", except `@ts-expect-error` in unit tests.

**Recommendation:** keep. Biome has no description-length check, so the "with a description" half is a Gap in Biome and should be marked as one.

### 3. No non-null `!`: agreed

- **typescript-eslint:** `no-non-null-assertion` is in `strict`.
- **Biome:** `noNonNullAssertion` is recommended.
- **Google:** "should not use… without an obvious or explicit reason".

**Recommendation:** keep.

### 4. `type`, not `interface`: contested

Who defaults to `interface`:

- **TS handbook:** "you can choose based on personal preference… If you would like a heuristic, use `interface` until you need to use features from `type`." Since TS 4.2, type alias names no longer get lost in error messages, so the old error-message argument for interfaces is gone ([everyday types](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html)).
- **TS Performance wiki:** "extending types with `interface`s/`extends` is suggested over creating intersection types" ([wiki](https://github.com/microsoft/TypeScript/wiki/Performance)). This argues against `&`, not against `type` as such.
- **typescript-eslint:** `consistent-type-definitions` defaults to `interface`, in `stylistic`. Its docs call interfaces "the prevailing, most common style" and say the performance difference rarely matters ([rule](https://typescript-eslint.io/rules/consistent-type-definitions/)).
- **Google:** "use interfaces instead of a type alias for the object literal expression."
- **Biome:** `useConsistentTypeDefinitions` defaults to `interface`.

Who defaults to `type`:

- **Total TypeScript:** "use types by default until you need a specific feature of interfaces, like 'extends'", but "Interfaces are still my recommendation for object inheritance" ([article](https://www.totaltypescript.com/type-vs-interface-which-should-you-use)).
- **mkosir:** "Define all types using type alias."

So the split is the TS team, Google, typescript-eslint and Biome versus Pocock and mkosir. All sources agree on one point: compose object types with `interface … extends` rather than big `&` intersections.

**Recommendation:** keep `type`. It reads uniformly with unions and mapped types, and it rules out accidental declaration merging. Pocock's reasoning backs it, so it doesn't rest on mkosir alone. The real cost is narrow: deep `A & B & C` intersections on hot types. Add a `CODING_STANDARDS.md` line: "prefer flat object types over deep intersections; if an intersection gets slow, an `interface extends` is acceptable with a comment." `useConsistentTypeDefinitions` has no exception mechanism, so that one needs a suppression comment.

### 5. `Array<T>`, not `T[]`: contested

- **typescript-eslint:** `array-type` defaults to `array` (`T[]`), in `stylistic` ([rule](https://typescript-eslint.io/rules/array-type/)).
- **Biome:** `useConsistentArrayType` defaults to `shorthand` ([rule](https://biomejs.dev/linter/rules/use-consistent-array-type/)).
- **TS handbook:** introduces `number[]` first.
- **Google:** in effect `array-simple`: `T[]` for simple types, and "For anything more complex, use the longer form `Array<T>`."
- **mkosir:** `generic`. This is the only source found that requires `Array<T>` everywhere.

**Recommendation:** the owner's call, at near-zero cost either way. The old skill's reason was consistency with `ReadonlyArray<T>` and `Promise<T>`. That holds up, but it is a minority position that comes from one source. Biome has only `shorthand` and `generic`, with no `array-simple` option, so Google's middle ground isn't available in Biome. If the owner wants to follow the majority, switch to `shorthand` and write `readonly T[]` instead of `ReadonlyArray<T>`. If consistent generic syntax matters more, keep `generic` and note that it's a deliberate minority choice. I lean slightly toward `shorthand`, because generated configs then match what every other toolchain defaults to.

### 6. `import type`: agreed

- **Biome:** `useImportType` is recommended.
- **typescript-eslint:** `consistent-type-imports` is in no shared config. Its docs say it can produce "conflicting and/or duplicate reports" alongside `verbatimModuleSyntax`, and that you can drop it if TS's diagnostics suffice ([rule](https://typescript-eslint.io/rules/consistent-type-imports/)).
- **TS 5.8:** recommends `verbatimModuleSyntax` alongside `erasableSyntaxOnly` ([5.8 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html)).
- **TS 5.9:** `tsc --init` now emits `verbatimModuleSyntax` ([5.9 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-9.html)).
- **Google:** "You may use `import type {...}`".

**Recommendation:** keep the Convention. Also make `verbatimModuleSyntax` part of what `init` checks or recommends in tsconfig. The skill's reason, "helps bundlers prune", is the weaker of the two. The better reason is that the import is erased verbatim and type stripping works.

### 7. No `enum` / `namespace`: agreed, with Google dissenting on enums

- **TS 5.8 `erasableSyntaxOnly`:** errors on `enum`, on `namespace` with runtime code, on parameter properties, and on `import =`. It was motivated by Node's type stripping ([5.8 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-8.html)).
- **Total TypeScript:** "weird enough for me not to recommend them" ([enums](https://www.totaltypescript.com/why-i-dont-like-typescript-enums)).
- **mkosir:** bans enums.
- **typescript-eslint:** `no-namespace` is in `recommended`. No core rule bans enums.
- **Google:** allows plain `enum`, bans `const enum` and `namespace`.

**Recommendation:** keep. Recommend `erasableSyntaxOnly` in tsconfig, and add Biome `style/noParameterProperties` to the canonical list, since it is the third construct `erasableSyntaxOnly` bans.

### 8. No `React.FC`: agreed, but the old rationale is outdated

The skill's reason, "`React.FC` implicitly adds `children`", has been false since `@types/react` 18 ([DefinitelyTyped #56210](https://github.com/DefinitelyTyped/DefinitelyTyped/pull/56210), merged 2022-04).

- **react-typescript-cheatsheet:** FC "is not needed"; with TS 5.1+ it is "mostly a stylistic choice" ([cheatsheet](https://react-typescript-cheatsheet.netlify.app/docs/basic/getting-started/function_components)).
- **mkosir:** "Avoid using React.FC".

The reasons that still hold:

- FC can't express generic components.
- It adds an annotation that a plain typed `props` parameter doesn't need.
- React 19 dropped `defaultProps` for function components, which removes the last of FC's typing benefits. This one is from general knowledge and wasn't re-verified.

**Recommendation:** keep the Convention and rewrite its rationale: "a plain function with typed props is simpler and supports generics."

### 9. Object args past N params (`useMaxParams`): contested threshold

Linter defaults:

| Linter | Rule | Default max |
| --- | --- | --- |
| ESLint | `max-params` | 3 ([rule](https://eslint.org/docs/latest/rules/max-params)) |
| oxlint | `eslint/max-params` | 3 |
| Biome | `useMaxParams` | 4, since v2.2.0, not recommended ([rule](https://biomejs.dev/linter/rules/use-max-params/)) |

Style guides set no number:

- **Google:** prefer destructured options "when there are more than a small handful of optional parameters."
- **mkosir:** "When a function accepts several related parameters, prefer a single object parameter", but "Keep positional parameters when their meaning and order are obvious."
- **The old skill:** object args from 2+ params, with an exception for `clamp(value, min, max)`.
- **Total TypeScript and Airbnb:** no position found.

A count can't capture "related" or "obvious order". That part is necessarily a Judgement call.

**Recommendation:** lint `max: 3`. It matches the ESLint and oxlint defaults, so every Toolchain enforces the same number, and it still lets `clamp(value, min, max)` through. Keep the stricter "2+ meaningful params" rule as a Judgement call in `CODING_STANDARDS.md`. A lint max of 2 would put suppressions on every natural three-argument utility.

### 10. Exhaustive switch: agreed

- **TS handbook:** exhaustiveness via `never` ([narrowing](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#exhaustiveness-checking)).
- **typescript-eslint:** `switch-exhaustiveness-check` is type-aware and opt-in. By default a `default` case does *not* count as covering a union (`considerDefaultExhaustiveForUnions: false`) ([rule](https://typescript-eslint.io/rules/switch-exhaustiveness-check/)).
- **Biome:** `useExhaustiveSwitchCases` is still **nursery**, uses its own type inference in the `types` domain, and has a `requireExplicitCase` option ([rule](https://biomejs.dev/linter/rules/use-exhaustive-switch-cases/)).
- **oxlint:** implements it through tsgolint.
- **mkosir:** enables the typescript-eslint rule.

**Conflict with Google:** "All `switch` statements must contain a `default`." If a `default` is required, put `x satisfies never` (or `const _: never = x`) inside it so exhaustiveness still works. Don't also enable Biome `useDefaultSwitchClause`.

**Recommendation:** keep. Note in the canonical rule list that the Biome Rule is nursery, so its behaviour may change between minors.

### 11. Unsafe `as`: agreed

- **typescript-eslint:** `no-unsafe-type-assertion` is type-aware and in no shared config. It flags assertions that narrow and allows ones that widen ([rule](https://typescript-eslint.io/rules/no-unsafe-type-assertion/)). `consistent-type-assertions` can also forbid asserting object literals.
- **Google:** assertions "are unsafe… should not use… without an obvious or explicit reason".
- **Biome:** `noUnsafeTypeAssertion` is nursery.

**Recommendation:** keep, flagged as nursery in Biome.

### 12. Explicit return types (exports only vs all): contested

Sources by scope, newest first:

- **Exports only (Google):** "A module's exported API must declare the return types that isolatedDeclarations requires… For all other functions… up to the code author" ([tsguide](https://google.github.io/styleguide/tsguide.html)).
- **Exports only (mkosir):** "explicit on the outside, implicit on the inside" via `explicit-module-boundary-types`.
- **Top-level functions (Total TypeScript, current):** "When declaring functions on the top-level of a module, declare their return types", components excepted, because they always return JSX ([article](https://www.totaltypescript.com/should-you-declare-return-types)). The older tip said "Your default attitude… should be 'don't use them'" ([old tip](https://www.totaltypescript.com/tips/dont-use-return-types-unless)), so Pocock has moved toward annotating.
- **TS team, isolatedDeclarations (TS 5.5):** errors on insufficiently annotated *exports* only, and needs `declaration` or `composite`. The release notes call it "case-by-case… some developer ergonomics… are lost" ([5.5 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-5.html)).
- **TS team, Performance wiki:** return types "can save the compiler a lot of work… there's no need to do this universally."
- **typescript-eslint:** `explicit-function-return-type` and `explicit-module-boundary-types` are in no shared config. Both docs say you can skip them unless performance or downstream consumers matter.
- **All functions (Biome `useExplicitType`):** nursery, requires return types on *every* function and method plus some variables, with no exports-only option ([rule](https://biomejs.dev/linter/rules/use-explicit-type/)).

No primary source requires annotating every function.

**Recommendation:** exported functions only, React components exempt. Don't adopt Biome `useExplicitType`: it is nursery, all-or-nothing, and noisy against what every source recommends. In Biome, mark this as a **Gap**, or offer `isolatedDeclarations` as an opt-in tsconfig flag for library packages only. In app repos `isolatedDeclarations` needs `declaration: true`, which most Vite and Next apps don't want. With ESLint, use `explicit-module-boundary-types`. Keep "exported functions declare return types" as a `CODING_STANDARDS.md` line so reviewers catch it where lint can't.

### 13. No barrel files: contested

**What the evidence actually measures** is dev, test and type-check cost, not production bundle size:

- **Vite:** importing one API through a barrel means "all the files in that barrel file need to be fetched and transformed… If possible, you should avoid barrel files" ([performance](https://vite.dev/guide/performance)).
- **TkDodo (2024-07):** dev page loads went from about 11k modules to 3.5k after removing internal barrels. Barrels also make circular imports easy, and their "encapsulation" is fake without extra lint. Library entry points are fine ([post](https://tkdodo.eu/blog/please-stop-using-barrel-files)).
- **Atlassian (2025-06):** 75% fewer build minutes, about 50% faster local unit tests, and 88% fewer CI unit tests selected. Bundle size saw only a "slight drop" ([post](https://www.atlassian.com/blog/atlassian-engineering/faster-builds-when-removing-barrel-files)).
- **Next.js:** `optimizePackageImports` is experimental and aimed at npm packages, not local barrels ([docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/optimizePackageImports)).

**Positions:**

- **bulletproof-react:** no feature barrels, because barrels "can cause issues for Vite to do tree shaking." Its reason is weaker than its conclusion: Vite's own docs point at dev-time cost, not tree-shaking.
- **FSD (the opposite view):** each slice's public API "should generally be represented by `index.ts`." FSD bans `export *` and admits the costs: tree-shaking trouble, circular imports and dev-server slowdown ([public API](https://feature-sliced.design/docs/reference/public-api)).
- **The old typescript-conventions skill:** cross-feature imports go through the feature's `index.ts`. That is the conflict the brief already flagged.
- **mkosir:** silent.

**Biome:**

- `noBarrelFile` is not recommended. It ignores `.d.ts` files and type-only re-exports ([rule](https://biomejs.dev/linter/rules/no-barrel-file/)).
- `noReExportAll` bans only `export *`.

**Recommendation:** ban barrels in app code (`noBarrelFile` + `noReExportAll`), with an override that allows the package entry point (`src/index.ts` named in `package.json` `exports`) in library packages. This is pragmatic because the measured wins are real for any project size, and the main argument *for* feature barrels is a public API. Item 15 handles public APIs differently: features don't import each other at all, so they need no public API. Rewrite the rationale as "dev server, test and type-check cost, and circular imports", not "tree-shaking". If the owner later allows cross-feature imports through a public API (item 15, option B), flip this to `noReExportAll` only, so a named-export `index.ts` per feature is allowed.

### 14. kebab-case files: contested, low stakes

- **For kebab-case:** Angular: "Separate words within a file name with hyphens" ([style guide](https://angular.dev/style-guide)). oxlint `unicorn/filename-case` defaults to kebab-case. bulletproof-react enforces it too.
- **Google:** "files are `snake_case`".
- **Biome:** `useFilenamingConvention` by default allows camelCase, kebab-case, snake_case, or a name equal to an export ([rule](https://biomejs.dev/linter/rules/use-filenaming-convention/)).
- **Airbnb:** filename matches the default export, which means PascalCase for components.

**Recommendation:** keep kebab-case. It is case-insensitive-filesystem safe, liscet already uses it, and it has framework precedent. Exempt framework-mandated names (Next.js `[slug]`, `_app`, and the like) with overrides.

### 15. Feature import boundaries: contested

Sources from strictest to loosest:

- **bulletproof-react** bans cross-feature imports outright: "compose different features at the application level." It enforces a one-way `shared → features → app` flow with `import/no-restricted-paths` zones in ESLint 8 `.eslintrc` style ([project-structure](https://github.com/alan2207/bulletproof-react/blob/master/docs/project-structure.md)).
- **FSD layers** ban same-layer slice imports by default ([layers](https://feature-sliced.design/docs/reference/layers)).
- **FSD cross-imports guide:** calls cross-imports "a warning sign that slices are becoming coupled". It prefers, in order: merge the slices, compose one layer up (slots, render props), or push domain logic down. If unavoidable, import through the public API and document it. It also says strictness should match the project: strict for long-lived systems, looser for early products ([guide](https://feature-sliced.design/docs/guides/issues/cross-imports)).
- **FSD `@x` notation:** a per-consumer public API, "a necessary compromise, not a recommended approach", for the Entities layer only.
- **mkosir:** organizes by feature, with relative imports inside a feature and absolute ones outside. Code used across pages moves to `common`. It doesn't address cross-feature imports.
- **The old skill:** allowed cross-feature imports through the barrel.

How each Toolchain can enforce this:

- **ESLint:** `eslint-plugin-boundaries` (v7, `boundaries/dependencies`; it also runs with oxlint) ([docs](https://www.jsboundaries.dev/docs/rules/)).
- **Biome:** no zone rule. Options are liscet's Grit plugin, or `noRestrictedImports` with `patterns` (v2.2+) scoped per folder through `overrides` (scoping not verified). Biome's recommended `noPrivateImports` can enforce a public API by tagging internals `@package` ([rule](https://biomejs.dev/linter/rules/no-private-imports/)).

**Recommendation:** option A, a default ban as the brief already has. Escape hatches in order: compose at the app or route layer; move the shared piece to the shared layer; as a documented last resort, a lint suppression with a reason. Don't adopt `@x`. Generalize the Grit plugin to `*/src/features/*`, and keep the one-way `shared → features → app` rule as a separate Convention, since bulletproof-react and FSD agree on it.

Option B, if a hard ban proves too strict in practice: allow imports only through a feature's named-export `index.ts`. In Biome that means `noPrivateImports` with `@package` tags, or the Grit plugin rewritten to allow `features/<x>` but not `features/<x>/**`. This is FSD's documented fallback. Item 13 would then relax to `noReExportAll` only.

### 16. `T`-prefixed generic names: contested

- **TS handbook:** no convention. It mixes `Type`, `Key` and `T`/`U` ([generics](https://www.typescriptlang.org/docs/handbook/2/generics.html)).
- **Google:** "may use a single upper case character (`T`) or `UpperCamelCase`". No prefix required.
- **Total TypeScript:** a single `T` for simple cases; once a name is descriptive, "I'll always prefix it with a T"; with multiple parameters, never a bare `T` (`TData`, `TError`) ([tip](https://www.totaltypescript.com/tips/how-to-name-your-types)).
- **mkosir:** a `T` prefix is required and single letters are disallowed.
- **typescript-eslint:** `naming-convention` gives a `prefix: ['T']` example that replaces the removed `generic-type-naming` rule.

**Recommendation:** adopt Pocock's version: bare `T` or `T` + PascalCase. In Biome that is `useNamingConvention` with `{ selector: { kind: "typeParameter" }, match: "^T([A-Z][A-Za-z0-9]*)?$" }`. That bans `K`, `V`, `Item` and `TItem_x` while allowing `T`. Whether a bare `T` sits alone or next to other parameters can't be linted, so "descriptive names when there are several" is a Judgement call. The brief's noise warning about `useNamingConvention` defaults still applies; measure it on liscet.

### 17. Boolean `is`/`has` prefixes: agreed as a convention, not lintable in Biome

- **For prefixes:** mkosir (`is, are, should, has, can, did, will`) and Airbnb ("use `isVal()` or `hasVal()`"). typescript-eslint's `naming-convention` doc includes a boolean-prefix example, which needs type info ([rule](https://typescript-eslint.io/rules/naming-convention/)).
- **Google:** silent.
- **Biome:** `useNamingConvention` has no type-based selector.
- **oxlint:** support via tsgolint is unverified.

**Recommendation:** a Judgement call for Biome. It can be a Rule in the ESLint Toolchain, where it would be Coverage that only ESLint has.

---

## CODING_STANDARDS.md judgement calls

### 18. Invalid states unrepresentable (discriminated unions, function modes as a union): agreed

- **react.dev:** "Avoid contradictions" and "avoid redundant state" in state structure ([choosing the state structure](https://react.dev/learn/choosing-the-state-structure)).
- **mkosir:** discriminated unions for component variants.
- **TS handbook:** narrowing on discriminated unions.

No dissent found. **Recommendation:** keep.

### 19. `null` = deliberately empty, `undefined` = never set: contested

- **mkosir:** this exact split.
- **Google:** "no general guidance to prefer one over the other"; follow the API you're dealing with.
- **TS team:** "use undefined" for the compiler's own code only (see Sources).
- **Lint:** no core rule enforces either side.

**Recommendation:** keep as a Judgement call, because the "one meaning per concept" half is uncontroversial. Phrase it as "pick one meaning per concept and follow the external API's choice at boundaries", so it doesn't contradict Google.

### 20. Constants `as const satisfies <Type>`, unions derived from them: agreed

- **TS 4.9:** introduced `satisfies` ([4.9 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html)).
- **Total TypeScript:** `as const` goes before `satisfies`. Since TS 5.3, `as const satisfies string[]` works without `readonly` ([satisfies](https://www.totaltypescript.com/how-to-use-satisfies-operator), [5.3](https://www.totaltypescript.com/the-typescript-5-3-feature-they-didn-t-tell-you-about)).
- **mkosir:** same.

**Recommendation:** keep. Note the 5.3 simplification, because the old skill's `ReadonlyArray<string>` workaround is no longer required.

### 21. ts-pattern `match().exhaustive()` for value-returning conditionals with 3+ cases: contested

- **For ts-pattern:** only the old skill. mkosir, the source the skill claimed to follow, **doesn't mention ts-pattern**. It uses `switch-exhaustiveness-check` instead ([guide](https://mkosir.github.io/typescript-style-guide/#discriminated-unions)).
- **ts-pattern's own README:** about 2 kB. Exhaustive matching costs "slightly longer compilation times". `.exhaustive()` throws at runtime on an unmatched value. No runtime benchmark numbers are published ([README](https://github.com/gvergnaud/ts-pattern)).
- **TC39 pattern matching:** still Stage 1 ([proposals](https://github.com/tc39/proposals/blob/main/stage-1-proposals.md)), so there is no native syntax coming soon.
- **Native alternative:** a `switch` with the exhaustiveness Rule (item 10) gives compile and lint-time exhaustiveness with no dependency. `satisfies never` covers the cases lint misses.

**Recommendation:** drop ts-pattern as a standard. Replace it with "value-returning conditionals over a union use an exhaustive `switch` (or an object lookup typed with `satisfies Record<Union, …>`); reach for ts-pattern when matching nested or structural shapes." That ties the standard to item 10's Rule instead of a library the repo may not have.

### 22. Booleans read as questions; custom hooks return objects; seed props are `initialX`

- **Booleans read as questions:** agreed (see 17).
- **Custom hooks return objects:** contested. Only mkosir mandates it ("A custom hook must always return an object"). react.dev says "Hooks may return arbitrary values" and its own examples return a bare boolean ([custom hooks](https://react.dev/learn/reusing-logic-with-custom-hooks)). No other source mandates either.
  - **Recommendation:** soften to "return an object when a hook returns more than two values, or values callers shouldn't have to name positionally; a `useState`-shaped `[value, setValue]` pair or a single value is fine."
- **`initialX` for seed props:** agreed in substance. react.dev, "Don't mirror props in state": "By convention, start the prop name with `initial` or `default`" ([choosing the state structure](https://react.dev/learn/choosing-the-state-structure)). mkosir allows only `initial`. To reset state when a prop changes, react.dev uses `key` ([You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect)).
  - **Recommendation:** allow `initialX` or `defaultX` (the latter matches DOM `defaultValue`). Add "reset by `key`, not by an Effect".

### 23. Feature components keep props required (design-system primitives excepted): agreed in spirit

- **mkosir:** "Strive to have the majority of props required."
- **bulletproof-react:** "Limit the number of props… splitting… or composition."
- **react.dev:** its "avoid contradictions" principle supports modelling variants as unions.

No dissent found. **Recommendation:** keep.

### 24. State in its category (server cache, URL, form, shared UI, local): agreed

- **TkDodo:** "It is the server who owns the data… Keep server and client state separate" ([practical React Query](https://tkdodo.eu/blog/practical-react-query)).
- **react.dev:** prefers framework or library data fetching over Effects.
- **mkosir:** global state is "a last resort".
- **bulletproof-react:** names all five categories ([state-management.md](https://github.com/alan2207/bulletproof-react/blob/master/docs/state-management.md)).

**Recommendation:** keep.

### 25. Features don't import each other; shared code moves to the shared layer: contested

See item 15. Same recommendation.

### 26. Error boundaries per route or feature: agreed

- **react.dev:** "You don't need to wrap every component… consider where it makes sense" ([Component](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)).
- **React Router:** "All applications should at a minimum export a root error boundary"; route modules catch errors automatically ([docs](https://reactrouter.com/how-to/error-boundary)).
- **Next.js:** `error.js` per segment, with `global-error.js` for the root ([docs](https://nextjs.org/docs/app/api-reference/file-conventions/error)).
- **bulletproof-react:** multiple boundaries.

**Recommendation:** keep, worded as "use the framework's route-level error convention plus boundaries around independently failing widgets". `eslint-plugin-react-hooks` 7 has an `error-boundaries` rule; see Missing.

### 27. Auth tokens in HttpOnly cookies: agreed

- **OWASP Session Management:** "Do not store authentication tokens… JWTs, refresh tokens… in" `localStorage`/`sessionStorage`. Use "`HttpOnly; Secure; SameSite=Strict` cookies (preferred)" or a Backend-for-Frontend ([cheat sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)).
- **bulletproof-react:** agrees.

**Recommendation:** keep, and add "or a BFF".

### 28. Tests: partly contested

- **Test user-visible behaviour, query by role/label first:** agreed. Testing Library's priority puts `getByRole` as the "top preference" and `getByTestId` last ([priority](https://testing-library.com/docs/queries/about#priority)). Kent C. Dodds agrees ([common mistakes](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)).
- **Snapshots only for design-system primitives:** agreed in spirit, framed by size rather than component type. Kent: snapshots longer than "a few dozen lines" go unreviewed ([effective snapshot testing](https://kentcdodds.com/blog/effective-snapshot-testing)). mkosir allows them "when the snapshot is short".
  - **Recommendation:** "snapshots only when small and focused". `no-large-snapshots` exists in the jest and vitest ESLint plugins.
- **`it('should … when …')`:** contested. Only mkosir mandates it. BetterSpecs (the RSpec community, read via search summaries) advises *against* starting with "should". Google Testing on the Toilet asks only for descriptive, behaviour-focused names.
  - **Recommendation:** make "describe the behaviour and the condition" the standard, with `should … when …` as the house phrasing rather than a requirement.

### 29. Fix a loose type at its source; types for external services generated from the schema: agreed

- **Google:** "fix the type at the source" in spirit; it discourages assertions.
- **typescript-eslint:** `no-unsafe-*` rules push the same way.
- **Generated types:** standard practice in GraphQL Codegen and openapi-typescript. This wasn't separately sourced in this research.

No dissent found. **Recommendation:** keep.

---

## Outdated material in the sources

- **bulletproof-react's tooling:** ESLint 8 `.eslintrc` with `import/no-restricted-paths`, `eslint-plugin-react-hooks` 4.6, React 18. Treat its principles as current and its config snippets as stale.
- **bulletproof-react's barrel rationale** ("tree shaking"): replace it with Vite's, TkDodo's and Atlassian's measured dev, test and CI costs.
- **The old skill's `React.FC` rationale** (implicit `children`): false since `@types/react` 18.
- **The old skill's "cross-feature through the barrel"** advice: superseded by the brief's decision; see 13 and 15.
- **The old skill's `as const satisfies ReadonlyArray<string>`:** `readonly` isn't needed since TS 5.3.
- **Citing the TS wiki for `undefined` over `null`:** the page disclaims community use.
- **Pocock's 2023-era "don't use return types":** superseded by his current "declare return types on top-level functions".

---

## Widely recommended conventions the brief is missing

Grouped by how strongly sources back them.

**Strongly backed: TS team defaults, typescript-eslint `recommended`/`strict`, react.dev:**

1. **tsconfig strictness.** `tsc --init` in TS 5.9 emits `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `isolatedModules` and `noUncheckedSideEffectImports` ([5.9 notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-9.html)). TS 6.0 makes `strict` the default. Total TypeScript adds `noImplicitOverride` and leaves out `exactOptionalPropertyTypes` ([cheat sheet](https://www.totaltypescript.com/tsconfig-cheat-sheet)). Add `erasableSyntaxOnly` to back item 7. These aren't lint Rules, but `init` could check or suggest them. This needs a scoping decision.
2. **Promise hygiene.** typescript-eslint `recommended-type-checked` includes `no-floating-promises`, `no-misused-promises` and `await-thenable`. Biome has `noFloatingPromises` and `noMisusedPromises`, both nursery and using Biome's own inference. oxlint covers them via tsgolint.
3. **Errors.** `only-throw-error` (recommended-type-checked) and `use-unknown-in-catch-callback-variable` (strict-type-checked). Google: assume thrown values are `Error`s.
4. **React hooks rules.** `rules-of-hooks` and `exhaustive-deps` map to Biome `useHookAtTopLevel` and `useExhaustiveDependencies`, both recommended in Biome's React domain.
5. **React Compiler-era rules** in `eslint-plugin-react-hooks` 7: `set-state-in-effect`, `set-state-in-render`, `refs`, `purity`, `immutability`, `static-components`, `error-boundaries` and more. They "can be used even if your app hasn't adopted the compiler" ([reference](https://react.dev/reference/eslint-plugin-react-hooks)). They are the lintable form of "You Might Not Need an Effect". **In Biome these are largely a Gap**: only the nursery `useReactCompiler` might cover them (unverified).
6. **Keys and nested components.** `useJsxKeyInIterable` and `noArrayIndexKey` are Biome-recommended. `noNestedComponentDefinitions` is opt-in in Biome and matches react.dev's "never nest their definitions".
7. **Leaked `&&` render** (`noLeakedRender`, opt-in) and **`forwardRef` unneeded in React 19** (`noReactForwardRef`, opt-in).

**Commonly backed by style guides:**

8. **No default exports.** Google: "Do not use default exports." mkosir agrees; Airbnb dissents. Biome `noDefaultExport` needs overrides for framework files: Next `page`/`layout`/`route`, `*.config.*`, stories.
9. **Naming.** Acronyms as words (`parseUrl`): Google, mkosir, and Biome's `strictCase` default. Module-level `CONSTANT_CASE`: Google, mkosir. The old skill had both in its naming table, but the brief dropped them.
10. **Core hygiene:**
    - `prefer-const` → Biome `useConst`
    - `eqeqeq`, allowing `== null` (Google) → `noDoubleEquals`
    - no parameter reassignment → `noParameterAssign`
    - braces on blocks → `useBlockStatements`
    - no nested ternaries → `noNestedTernary`
    - no unused variables and imports
    - import sorting → Biome `organizeImports` assist
11. **Test linting.** Testing Library query priority (`eslint-plugin-testing-library`, ESLint-only) and `no-large-snapshots`.

**Contested, so probably leave out:** `strict-boolean-expressions` (its own docs say it "can be quite strict"), `prefer-readonly-parameter-types` (impractical with DOM and React types), and Google's mandatory `default` in every switch (conflicts with item 10).

## Open questions this raises for the map

- **Exports-only return types:** Biome can't express them, so this is a Gap, an opt-in `isolatedDeclarations`, or a Judgement call. Which one?
- **Nursery Rules:** should the canonical rule list claim them (exhaustive switch, unsafe `as`, floating promises) when their behaviour can change in a Biome minor? Or claim them with a "nursery" marker and pin the Biome version?
- **tsconfig:** does kemptlint's scope include tsconfig flags (`noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`)? They enforce several Conventions better than lint does.
- **React Compiler lint rules:** Biome has a large Gap here (`set-state-in-effect` and the like). Is that acceptable for the Biome-first build, or does it shift the Toolchain priority?
- **Feature boundaries:** pick option A (hard ban) or B (public API). The barrel-file Rule depends on the answer.
