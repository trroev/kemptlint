# Brief: shared lint and format config + coding standards

> This is the original brief, kept for history. Some of it is out of date: where it differs from the decisions in [issue #1](https://github.com/trroev/kemptlint/issues/1), the issue wins.

## Scope (supersedes "Biome preset" below)

An npm package with an `init` CLI. It asks the user which toolchain to use (Biome, oxlint + oxfmt, ESLint + Prettier, maybe more) and writes that toolchain's config. One **canonical rule list** is the single source of truth: each convention maps to a rule in each toolchain, or is marked as having no equivalent there. The Biome table below is the first column of that map. One set of fixtures is shared across toolchains: each fixture violates one convention, and every toolchain that claims the convention must fail on it.

Build Biome end to end first (rules, fixtures, `init`, publishable), then add each further toolchain against the same fixtures.

Replaces the deprecated `typescript-conventions` and `bulletproof-react` skills. Decided 2026-12-18.

## Decisions already made

- Mechanical rules become a **shared Biome preset**: deterministic, no context cost, catches human code too.
- Judgement calls become a short **`CODING_STANDARDS.md`** (~35 lines) per repo, copied from a template. The reviewer reads it, not the implementer: `mattpocock-skills:code-review`'s Standards axis already checks a repo's documented standards, so `/take-task` picks it up.
- **Stop depending on `ultracite`.** The preset stands alone.
- The global TypeScript hard rule is gone; nothing loads these conventions per session any more.

## Open question: what replaces ultracite's rules

liscet's `biome.json` extends `ultracite/biome/{core,react,next}` (ultracite 8.3.2, MIT): 373 rules at `error` (core 346, react 20, next 7) plus 47 `off`. Options:

1. Biome `recommended: true` + a curated list of non-recommended rules, each with a reason.
2. Vendor ultracite's rule sets (with MIT attribution), then layer the conventions on top: same behaviour, ~900 lines to own.
3. `recommended: true` + the convention rules only.

Also decide where the preset lives (a folder in the skills repo vs its own npm package; Biome `extends` takes a path or a package) and whether to migrate liscet in the same effort. Measure option 1/3 against a scratch copy of liscet before choosing.

## Convention rules (all confirmed to exist in Biome 2.6.10)

| Convention | Rule |
| --- | --- |
| no `any` | `suspicious/noExplicitAny` |
| no `@ts-ignore` | `suspicious/noTsIgnore` |
| no `!` | `style/noNonNullAssertion` |
| `type`, not `interface` | `style/useConsistentTypeDefinitions` `{ style: "type" }` (liscet has it) |
| `Array<T>` | `style/useConsistentArrayType` `{ syntax: "generic" }` (liscet has it) |
| `import type` | `style/useImportType` |
| no `enum` / `namespace` | `style/noEnum`, `style/noNamespace` |
| no `React.FC` | `style/noRestrictedTypes` `{ types: { … } }` |
| object args past N params | `complexity/useMaxParams` `{ max }` (default 4; skill implied 2–3) |
| exhaustive switch | `nursery/useExhaustiveSwitchCases` |
| unsafe `as` | `nursery/noUnsafeTypeAssertion` |
| explicit types | `nursery/useExplicitType` covers all functions, not just exports; for exports only, consider tsconfig `isolatedDeclarations` |
| no barrel files | `performance/noBarrelFile`, `performance/noReExportAll` |
| kebab-case files | `style/useFilenamingConvention` (liscet has it, scoped) |
| feature import boundaries | liscet's `tooling/biome/feature-relative-imports.grit` (hard-codes `apps/web/src/features/`; generalize to `*/src/features/`) plus `style/noRestrictedImports` per layer |

`TItem`-style generics: `style/useNamingConvention` with a `{ selector: { kind: "typeParameter" }, match: … }` convention. Turning the rule on also applies its default conventions everywhere (ultracite turns it off), so check the noise on liscet first.

Not checkable in Biome (no type info): boolean `is`/`has` prefixes.

Probe every rule: write a fixture that violates only it, confirm it fails, and confirm a clean fixture passes.

## CODING_STANDARDS.md: the judgement calls to keep

- Invalid states unrepresentable: discriminated unions over optional fields or multiple booleans; function modes as a union.
- `null` = deliberately empty, `undefined` = never set; one meaning per concept.
- Constants are `as const satisfies <Type>`, unions derived from them.
- Fix a loose type at its source rather than asserting.
- Types for external services are generated from the schema.
- Object args for 2+ meaningful params unless positional reads naturally (`clamp(value, min, max)`).
- ts-pattern `match().exhaustive()` for value-returning conditionals with more than two cases.
- Booleans read as questions; custom hooks return objects; a prop that only seeds state is `initialX`.
- Feature components keep props required (design-system primitives excepted).
- State goes in its category: server cache, URL, form, shared UI (low-velocity store/context), local.
- Features don't import each other; shared code moves to the shared layer.
- Error boundaries per route or feature; auth tokens in HttpOnly cookies.
- Tests: user-visible behaviour, query by role/label first, `it('should … when …')`, snapshots only for design-system primitives.

The source material is in the two deprecated `SKILL.md` files and `bulletproof-react/references/`. Note the conflict to resolve: the old TypeScript skill said import across features through a barrel; bulletproof-react bans barrels and cross-feature imports. The preset above sides with bulletproof-react.
