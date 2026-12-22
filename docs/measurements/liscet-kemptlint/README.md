# liscet: ultracite vs kemptlint's built Biome config, counted by rule

Measured 2026-12-22 on a scratch clone of liscet at `d090844`, the commit measured in [liscet-ultracite](../liscet-ultracite/README.md). liscet itself is untouched. kemptlint is the packed tarball of `d9c2349`. Biome 2.6.10, ultracite 8.3.2.

Unlike the earlier report, this runs `biome check --error-on-warnings`, so formatting and import order count too. liscet's own `comments`, `rule-set-docs` and `readmes` scripts aren't part of it.

## Configurations

- **ultracite**: liscet's `biome.json` as is.
- **init**: exactly the `biome.json` that `kemptlint init` writes (`init.biome.json`).
- **kemptlint**: the same, plus what liscet would carry over: its ignored folder, GritQL plugin, Markdown setting and overrides, and the Tailwind CSS parser setting it got from ultracite (`kemptlint.biome.json`).

## Diagnostics by rule

| Rule | ultracite | init | kemptlint | Left after `format` |
| --- | ---: | ---: | ---: | ---: |
| `assist/source/organizeImports` | 0 | 367 | 367 | 0 |
| `format` | 0 | 349 | 240 | 0 |
| `style/useConsistentArrayType` | 0 | 157 | 157 | 157 |
| `nursery/noUnsafeTypeAssertion` | 0 | 44 | 44 | 44 |
| `nursery/noFloatingPromises` | 0 | 13 | 13 | 13 |
| `performance/noReExportAll` | 0 | 10 | 10 | 10 |
| `parse` | 0 | 9 | 0 | 0 |
| `style/noDefaultExport` | 0 | 8 | 0 | 0 |
| `nursery/useReactCompiler` | 0 | 4 | 4 | 4 |
| `a11y/noLabelWithoutControl` | 0 | 3 | 3 | 3 |
| `complexity/useMaxParams` | 0 | 2 | 2 | 2 |
| **Total errors** | **0** | **966** | **840** | **233** |
| `suppressions/unused` (warnings, which also fail) | 0 | 4 | 4 | 4 |

- **Formatting and import order (607 of 840)** are fixed by `biome check --write --linter-enabled=false`, kemptlint's `format` script. All but 2 of the 240 format errors come from trailing commas (`all`, where ultracite has `es5`); the other 2 are YAML files.
- **`useConsistentArrayType` (157)** is the `T[]` convention: liscet chose `Array<T>`. A plain `--write` doesn't fix it.
- **The other 76 errors** need a person. 15 of the 44 unsafe assertions are in tests.
- The **`init`-only** errors: 109 more format errors (96 Markdown), 9 Tailwind CSS parse errors, and 8 default exports that liscet's overrides exempt.
- The earlier draft's noise is gone: `useExplicitType` (437), `useNamingConvention` (182) and `noBarrelFile` (86) all report 0.

## React, Next and test rules are off in liscet

Biome turns its React, Next and test domains on by reading versions in `package.json`. liscet's say `catalog:` (pnpm catalogs), and Biome doesn't resolve that, so those rules never run. kemptlint doesn't set `linter.domains`.

`probe.sh` shows it. It adds a missing `key`, an `<img>` and an `it.only` to all 14 workspace packages:

- as built: none of the three is reported in any package
- with real version numbers in `apps/web` and `packages/ui`: all three are reported in both
- with `linter.domains` set to `react`, `next` and `test`: all three are reported in every package

It also explains one unused suppression, for `noArrayIndexKey`. The other three are two `useBaseline` (a lost rule) and one `noLabelWithoutControl` (ultracite's options for it are lost).

## Ultracite rules lost

ultracite + liscet turn on 454 rules. kemptlint as built turns on 340 in liscet and loses **123**: 104 it doesn't have, and 19 that only the `catalog:` problem turns off. None fires on liscet today. The list is computed from the configs and Biome's rule metadata, not from running each rule.

### Lost for good (104)

- **complexity** (15): `noDivRegex`, `noExcessiveCognitiveComplexity`, `noExcessiveNestedCallbacks`, `noForEach`, `noRedundantDefaultExport`, `noUnnecessaryTemplateExpression`, `noUselessCatchBinding`, `noUselessReturn`, `noUselessStringConcat`, `noUselessUndefined`, `useArrayFind`, `useArraySome`, `useRegexpTest`, `useSimplifiedLogicExpression`, `useWhile`
- **correctness** (5): `noBeforeInteractiveScriptOutsideDocument`, `noRestrictedElements`, `noUndeclaredVariables`, `useImageSize`, `useSingleJsDocAsterisk`
- **nursery** (1): `useTailwindSortedClasses`
- **performance** (3): `noDelete`, `noSyncScripts`, `useTopLevelRegex`
- **style** (59): `noExcessiveClassesPerFile`, `noExportedImports`, `noIncrementDecrement`, `noInferrableTypes`, `noMultiAssign`, `noMultilineString`, `noNegationElse`, `noParameterProperties`, `noRestrictedGlobals`, `noRestrictedImports`, `noRootType`, `noShoutyConstants`, `noSubstr`, `noTopLevelLiterals`, `noUnusedTemplateLiteral`, `noUselessElse`, `noValueAtRule`, `noYodaExpression`, `useAsConstAssertion`, `useAtIndex`, `useCollapsedElseIf`, `useCollapsedIf`, `useConsistentArrowReturn`, `useConsistentBuiltinInstantiation`, `useConsistentEnumValueType`, `useConsistentGraphqlDescriptions`, `useConsistentMemberAccessibility`, `useConsistentMethodSignatures`, `useConsistentObjectDefinitions`, `useDefaultParameterLast`, `useDefaultSwitchClause`, `useDestructuring`, `useDomQuerySelector`, `useEnumInitializers`, `useForOf`, `useFragmentSyntax`, `useGraphqlNamingConvention`, `useGroupedAccessorPairs`, `useImportsFirst`, `useInputName`, `useLoneExecutableDefinition`, `useNamedCaptureGroup`, `useNodeAssertStrict`, `useNumberNamespace`, `useNumericSeparators`, `useObjectSpread`, `useReactFunctionComponents`, `useReadonlyClassProperties`, `useReduceTypeParameter`, `useSelfClosingElements`, `useShorthandAssign`, `useSpreadOverApply`, `useSymbolDescription`, `useThisInClassMethods`, `useThrowNewError`, `useTrimStartEnd`, `useUnicodeRegex`, `useUnifiedTypeSignatures`, `useVarsOnTop`
- **suspicious** (21): `noAlert`, `noBitwiseOperators`, `noDuplicateGraphqlOperationName`, `noDuplicateSelectors`, `noDuplicatedSpreadProps`, `noEmptyBlockStatements`, `noEmptyObjectKeys`, `noEmptySource`, `noEqualsToNull`, `noForIn`, `noLoopFunc`, `noParametersOnlyUsedInRecursion`, `noReactForwardRef`, `noReturnAssign`, `useAwait`, `useBaseline`, `useGuardForIn`, `useNumberToFixedDigitsArgument`, `useRequiredScripts`, `useStaticResponseMethods`, `useStrictMode`

`noRestrictedImports` is lost only at the top level: liscet's own overrides still turn it on.

### Lost only because of `catalog:` (19)

`correctness/noChildrenProp`, `correctness/noComponentHookFactories`, `correctness/noJsxNamespace`, `correctness/noRenderReturnValue`, `correctness/useExhaustiveDependencies`, `correctness/useHookAtTopLevel`, `correctness/useInlineScriptId`, `correctness/useJsxKeyInIterable`, `correctness/useReactAsyncServerFunction`, `performance/noImgElement`, `performance/noUnwantedPolyfillio`, `performance/useGoogleFontPreconnect`, `security/noDangerouslySetInnerHtml`, `security/noDangerouslySetInnerHtmlWithChildren`, `style/noHeadElement`, `suspicious/noArrayIndexKey`, `suspicious/noDocumentImportInPage`, `suspicious/noHeadImportInDocument`, `suspicious/noReactStringRefs`

### Kept, but can't fail lint (28)

ultracite sets these to `error`. Biome's default for them is `info`, which `--error-on-warnings` ignores. The 53 rules that drop to `warn` still fail.

`complexity/noExtraBooleanCast`, `complexity/noFlatMapIdentity`, `complexity/noUselessCatch`, `complexity/noUselessConstructor`, `complexity/noUselessContinue`, `complexity/noUselessEmptyExport`, `complexity/noUselessEscapeInRegex`, `complexity/noUselessFragments`, `complexity/noUselessLabel`, `complexity/noUselessLoneBlockStatements`, `complexity/noUselessRename`, `complexity/noUselessStringRaw`, `complexity/noUselessSwitchCase`, `complexity/noUselessTernary`, `complexity/noUselessThisAlias`, `complexity/noUselessTypeConstraint`, `complexity/noUselessUndefinedInitialization`, `complexity/useFlatMap`, `complexity/useIndexOf`, `complexity/useLiteralKeys`, `correctness/useParseIntRadix`, `style/useArrayLiterals`, `style/useExponentiationOperator`, `style/useNodejsImportProtocol`, `style/useShorthandFunctionType`, `style/useTemplate`, `suspicious/noDuplicateFields`, `suspicious/noQuickfixBiome`

### Gained (9)

`a11y/noAutofocus`, `complexity/noImportantStyles`, `complexity/useMaxParams`, `nursery/noFloatingPromises`, `nursery/noUnsafeTypeAssertion`, `nursery/useExhaustiveSwitchCases`, `nursery/useReactCompiler`, `performance/noReExportAll`, `style/useNamingConvention`

### Sorting actions

ultracite also turns on Biome's sorting for JSX attributes, interface members, type fields, CSS properties and `package.json`, and duplicate-class removal. kemptlint sets only import sorting.

## Rerun

With a liscet clone at `liscet-scratch/` (`pnpm install --frozen-lockfile --ignore-scripts`, then `pnpm add -Dw <packed kemptlint tarball>`), a copy of its `biome.json` at `liscet-biome.json`, and this folder and `liscet-ultracite` side by side:

```sh
python3 build.py liscet-biome.json .
./run.sh liscet-scratch liscet-biome.json ultracite.json
./run.sh liscet-scratch init.biome.json init.json
./run.sh liscet-scratch kemptlint.biome.json kemptlint.json
python3 count.py ultracite.json init.json kemptlint.json
python3 lost.py liscet-scratch liscet-biome.json <kemptlint>/dist/biome.json lost.json
```

`probe.sh <dir> <absolute path to kemptlint.biome.json>` edits its clone, so give it a throwaway one at `<dir>/probe`. It writes to `<dir>/out`.
