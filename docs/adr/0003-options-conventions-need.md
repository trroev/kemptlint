# Options some conventions need to match only themselves

A fixture violates exactly one Convention, so a Rule that reports more than its own Convention gets options that narrow it, and one that reports less gets an option that widens it, or a second Rule. These options, all in `packages/kemptlint/src/conventions.ts`, look removable and aren't:

- **`return-types`** sets `allowArgumentsExplicitlyTypedAsAny`. Without it the Rule also reports `any` parameters, which is `no-any`.
- **`generic-names` in Biome** ends with a `.*` catch-all. Without one, the Rule's default naming conventions apply too.
- **`boolean-names` in ESLint** skips destructured variables and parameters, such as `const { data, loading } = …` and component props, because someone else chose those names.
- **`no-undeclared-dependencies` in ESLint** adds `import-x/no-unresolved`, because `no-extraneous-dependencies` skips packages that aren't installed. Its `ignore` leaves only bare package names.
- **`no-prop-mutation` in Biome** adds `useReactCompiler`, because `noReactPropAssignments` misses arrow functions.
- **`exhaustive-switch` in Biome** sets `requireExplicitCase`. Without it the Rule accepts any `switch` that has a `default`, which the other Toolchains report.
- **`array-syntax` in Biome** adds a GritQL plugin (`array-syntax.grit`) for the element types `useConsistentArrayType` skips. It ignores `extends` and `implements` lists, where `T[]` isn't valid. Its fix is unsafe because it drops comments.
- **`no-react-fc` in Biome** adds a GritQL plugin (`no-react-fc.grit`) for `React.FC` and `React.FunctionComponent`, because `noRestrictedTypes` matches only names without a dot.

## How the list is checked

- A Convention's id is also the name of its fixture's file or folder, which is how tests find it.
- Adding a Toolchain to `TOOLCHAINS` in `shape.ts` makes every Convention without an entry for it a type error. That's deliberate: a missing entry must be a decision, a Rule or a Gap.
- `generate.ts` throws when Conventions with different `files` or `exempt` share a Rule. Otherwise one Convention's exemption would silently turn off the other.
- ESLint lints JavaScript without type information, so `generate.ts` turns Rules marked `typescriptOnly` off there.
