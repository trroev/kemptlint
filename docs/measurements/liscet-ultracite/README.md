# liscet: ultracite vs brief options 1 and 3, counted by rule

Measured 2026-12-21 on a scratch clone of liscet at `d090844` (liscet itself untouched). Biome 2.6.10, ultracite 8.3.2, Node 24.18.0. Lint only (`biome lint`); formatter and assist settings were kept identical to ultracite's in every run, so `biome check`'s format and import-sorting results don't change. liscet's `pnpm lint` also runs its own `comments`, `rule-set-docs` and `readmes` scripts, which no option touches.

## Configurations

- **ultracite**: liscet's `biome.json` as is (extends `ultracite/biome/{core,react,next}`).
- **option 3**: ultracite's non-rule settings (files, formatter, parsers, vcs, overrides) with `linter.rules` replaced by `recommended: true` + the convention rules (brief's table + `noDefaultExport` + `noConsole`, all at `error`), liscet's own overrides (filename convention, import bans, GritQL plugin) kept, and `linter.domains: { react, next: "recommended" }` as the React layer would set. Generics: `useNamingConvention` with a `typeParameter` convention matching `T([A-Z][A-Za-z0-9]*)?`; max params 3.
- **option 1**: option 3 + the research's hygiene candidates: `noFloatingPromises`, `noParameterAssign`, `useBlockStatements`, `noNestedTernary`, `noParameterProperties`, `noNestedComponentDefinitions`, `noLeakedRender`. A draft only; the real curation is the "What replaces ultracite's rules" ticket.

Exact configs are `option3-react.biome.json` and `option1-react.biome.json` (the non-`-react` variants omit the domains).

## Diagnostics by rule

| Rule | ultracite | option 3 | option 1 |
| --- | ---: | ---: | ---: |
| `nursery/useExplicitType` | 0 | 437 | 437 |
| `style/useNamingConvention` | 0 | 182 | 182 |
| `performance/noBarrelFile` | 0 | 86 | 86 |
| `nursery/noUnsafeTypeAssertion` | 0 | 44 | 44 |
| `nursery/noFloatingPromises` | 0 | — | 13 |
| `performance/noReExportAll` | 0 | 10 | 10 |
| `a11y/noLabelWithoutControl` | 0 | 3 | 3 |
| `suppressions/unused` (warning) | 0 | 3 | 3 |
| `complexity/useMaxParams` | 0 | 2 | 2 |
| `deserialize` (info) | 0 | 1 | 1 |
| **Total errors** | **0** | **764** | **777** |

Every other convention rule (no `any`, `@ts-ignore`, `!`, `interface`, `T[]`, value-imported types, enums, namespaces, `React.FC`, default exports, `console`, exhaustive switch) reports 0: liscet already complies.

## What the noise is

- **`useExplicitType` (437 in 207 files, 62 of them tests).** It requires types on every function, including callbacks and components. The research recommends exports-only, which Biome can't express; this is the cost of adopting it as-is.
- **`useNamingConvention` (182, none from type parameters).** As the brief warned, enabling it applies Biome's default conventions everywhere: 162 object property names not in camelCase, 19 `strictCase` hits on consecutive capitals, 1 const name. The `T`-prefix convention itself found nothing to report.
- **`noBarrelFile` + `noReExportAll` (96).** 73 are the component-directory `index.ts` barrels that liscet's CODING_STANDARDS.md requires (`Button/index.ts`); 22 are other `index.ts` files; 1 elsewhere.
- **`noUnsafeTypeAssertion` (44, 15 in tests).**
- **`noLabelWithoutControl` (3) and one unused suppression.** Recommended, but ultracite configured it with `labelComponents: ["Label"]` and `inputComponents`; without those options it fires on different lines. Options on recommended rules are lost along with the explicit rule list.
- **`useMaxParams` (2)**, both in test helpers with 4 parameters.
- **`deserialize` (1).** Biome 2.6 deprecates `linter.rules.recommended` in favour of `preset`; kemptlint should use `preset`.
- **Unused suppressions (3):** two `useBaseline` (a lost rule) in `tailwind.css`, one `noLabelWithoutControl` (options above). Without the React domain, liscet's `noArrayIndexKey` suppression also goes unused: React rules are domain-gated in Biome 2, not part of `recommended`.

## Severity: 88 rules quietly downgraded

ultracite sets every rule it lists to `error`. Under `recommended`, 88 of those rules still run but at their default severity, 59 at `warn` and 29 at `info`, so `biome check` no longer fails on them without `--error-on-warnings`. kemptlint has to set severity explicitly for any baseline rule it wants to fail CI.

- **warn / info** rules:
  - **info** (29): `complexity/noExtraBooleanCast`, `complexity/noFlatMapIdentity`, `complexity/noUselessCatch`, `complexity/noUselessConstructor`, `complexity/noUselessContinue`, `complexity/noUselessEmptyExport`, `complexity/noUselessEscapeInRegex`, `complexity/noUselessFragments`, `complexity/noUselessLabel`, `complexity/noUselessLoneBlockStatements`, `complexity/noUselessRename`, `complexity/noUselessStringRaw`, `complexity/noUselessSwitchCase`, `complexity/noUselessTernary`, `complexity/noUselessThisAlias`, `complexity/noUselessTypeConstraint`, `complexity/noUselessUndefinedInitialization`, `complexity/useFlatMap`, `complexity/useIndexOf`, `complexity/useLiteralKeys`, `correctness/useParseIntRadix`, `performance/useGoogleFontPreconnect`, `style/useArrayLiterals`, `style/useExponentiationOperator`, `style/useNodejsImportProtocol`, `style/useShorthandFunctionType`, `style/useTemplate`, `suspicious/noDuplicateFields`, `suspicious/noQuickfixBiome`
  - **warn** (59): `complexity/noAdjacentSpacesInRegex`, `complexity/noArguments`, `complexity/noBannedTypes`, `complexity/noCommaOperator`, `complexity/noEmptyTypeParameters`, `complexity/noStaticOnlyClass`, `complexity/noThisInStatic`, `complexity/useArrowFunction`, `complexity/useDateNow`, `complexity/useMathMinMax`, `complexity/useNumericLiterals`, `complexity/useOptionalChain`, `complexity/useRegexLiterals`, `complexity/useSimpleNumberKeys`, `correctness/noUnusedFunctionParameters`, `correctness/noUnusedImports`, `correctness/noUnusedLabels`, `correctness/noUnusedPrivateClassMembers`, `correctness/noUnusedVariables`, `performance/noAccumulatingSpread`, `performance/noDynamicNamespaceImportAccess`, `performance/noImgElement`, `performance/noUnwantedPolyfillio`, `performance/useDomNodeTextContent`, `style/noDescendingSpecificity`, `style/noHeadElement`, `style/useConst`, `style/useDeprecatedReason`, `style/useExportType`, `style/useLiteralEnumMembers`, `suspicious/noApproximativeNumericConstant`, `suspicious/noCatchAssign`, `suspicious/noConfusingLabels`, `suspicious/noConfusingVoidType`, `suspicious/noConstEnum`, `suspicious/noDeprecatedMediaType`, `suspicious/noDocumentCookie`, `suspicious/noDocumentImportInPage`, `suspicious/noDuplicateEnumValues`, `suspicious/noEmptyBlock`, `suspicious/noExtraNonNullAssertion`, `suspicious/noGlobalIsFinite`, `suspicious/noGlobalIsNan`, `suspicious/noHeadImportInDocument`, `suspicious/noIrregularWhitespace`, `suspicious/noOctalEscape`, `suspicious/noProto`, `suspicious/noPrototypeBuiltins`, `suspicious/noReactStringRefs`, `suspicious/noRedundantUseStrict`, `suspicious/noSuspiciousSemicolonInJsx`, `suspicious/noTemplateCurlyInString`, `suspicious/noUselessEscapeInString`, `suspicious/noUselessRegexBackrefs`, `suspicious/useAdjacentOverloadSignatures`, `suspicious/useBiomeIgnoreFolder`, `suspicious/useDefaultSwitchClauseLast`, `suspicious/useGoogleFontDisplay`, `suspicious/useIsArray`

## Ultracite rules lost

ultracite + liscet turn on 454 rules. Option 3 turns on 333; **132 of ultracite's rules are lost** and 11 are gained (the convention rules, plus `noAutofocus` and `noImportantStyles`, which ultracite turns off but `recommended` keeps, and two domain-recommended nursery rules). Option 1 recovers the 6 marked ¹, losing 126.

None of the lost rules fires on liscet today (ultracite reports 0), so losing them costs nothing now; they are guards against future code. `noRestrictedImports` and `useFilenamingConvention` show as lost only at the top level: liscet's overrides still turn them on for its scoped paths.

- **a11y** (1): `noNoninteractiveElementInteractions`
- **complexity** (15): `noDivRegex`, `noExcessiveCognitiveComplexity`, `noExcessiveNestedCallbacks`, `noForEach`, `noRedundantDefaultExport`, `noUnnecessaryTemplateExpression`, `noUselessCatchBinding`, `noUselessReturn`, `noUselessStringConcat`, `noUselessUndefined`, `useArrayFind`, `useArraySome`, `useRegexpTest`, `useSimplifiedLogicExpression`, `useWhile`
- **correctness** (11): `noBeforeInteractiveScriptOutsideDocument`, `noGlobalDirnameFilename`, `noNestedComponentDefinitions`¹, `noNextAsyncClientComponent`, `noReactPropAssignments`, `noRestrictedElements`, `noUndeclaredDependencies`, `noUndeclaredVariables`, `noUnusedInstantiation`, `useImageSize`, `useSingleJsDocAsterisk`
- **nursery** (1): `useTailwindSortedClasses`
- **performance** (3): `noDelete`, `noSyncScripts`, `useTopLevelRegex`
- **security** (1): `useIframeSandbox`
- **style** (65): `noExcessiveClassesPerFile`, `noExportedImports`, `noIncrementDecrement`, `noInferrableTypes`, `noMultiAssign`, `noMultilineString`, `noNegationElse`, `noNestedTernary`¹, `noParameterAssign`¹, `noParameterProperties`¹, `noRestrictedGlobals`, `noRestrictedImports`, `noRootType`, `noShoutyConstants`, `noSubstr`, `noTopLevelLiterals`, `noUnusedTemplateLiteral`, `noUselessElse`, `noValueAtRule`, `noYodaExpression`, `useAsConstAssertion`, `useAtIndex`, `useBlockStatements`¹, `useCollapsedElseIf`, `useCollapsedIf`, `useConsistentArrowReturn`, `useConsistentBuiltinInstantiation`, `useConsistentEnumValueType`, `useConsistentGraphqlDescriptions`, `useConsistentMemberAccessibility`, `useConsistentMethodSignatures`, `useConsistentObjectDefinitions`, `useDefaultParameterLast`, `useDefaultSwitchClause`, `useDestructuring`, `useDomQuerySelector`, `useEnumInitializers`, `useErrorCause`, `useFilenamingConvention`, `useForOf`, `useFragmentSyntax`, `useGraphqlNamingConvention`, `useGroupedAccessorPairs`, `useImportsFirst`, `useInputName`, `useLoneExecutableDefinition`, `useNamedCaptureGroup`, `useNodeAssertStrict`, `useNumberNamespace`, `useNumericSeparators`, `useObjectSpread`, `useReactFunctionComponents`, `useReadonlyClassProperties`, `useReduceTypeParameter`, `useSelfClosingElements`, `useShorthandAssign`, `useSpreadOverApply`, `useSymbolDescription`, `useThisInClassMethods`, `useThrowNewError`, `useThrowOnlyError`, `useTrimStartEnd`, `useUnicodeRegex`, `useUnifiedTypeSignatures`, `useVarsOnTop`
- **suspicious** (35): `noAlert`, `noBitwiseOperators`, `noConstantBinaryExpressions`, `noDuplicateDependencies`, `noDuplicateGraphqlOperationName`, `noDuplicateSelectors`, `noDuplicatedSpreadProps`, `noEmptyBlockStatements`, `noEmptyObjectKeys`, `noEmptySource`, `noEqualsToNull`, `noEvolvingTypes`, `noForIn`, `noImportCycles`, `noJsxLeakedDollar`, `noLeakedRender`¹, `noLoopFunc`, `noNestedPromises`, `noParametersOnlyUsedInRecursion`, `noReactForwardRef`, `noReturnAssign`, `noShadow`, `noUnassignedVariables`, `noUnknownAttribute`, `noUnnecessaryConditions`, `noUnusedExpressions`, `noVar`, `useAwait`, `useBaseline`, `useErrorMessage`, `useGuardForIn`, `useNumberToFixedDigitsArgument`, `useRequiredScripts`, `useStaticResponseMethods`, `useStrictMode`

## Rerun

From a directory holding a scratch clone at `liscet-scratch/` (with `pnpm install --frozen-lockfile`) and this folder copied to `measure/`:

```sh
python3 measure/rules.py                 # catalogue Biome rules (recommended + domains) via `biome explain`
python3 measure/build.py                 # write kempt-base.json + option configs (needs liscet's original biome.json)
measure/run.sh measure/liscet-biome.json.bak ultracite   # copy of liscet's biome.json
measure/run.sh measure/option3-react.biome.json option3-react
measure/run.sh measure/option1-react.biome.json option1-react
python3 measure/count.py ultracite option3-react option1-react
python3 measure/lost.py
```

`rules.py` records domains only after its second pass (see `lost.py`, which expects `domains`/`domainRecommended` keys in `biome-rules.json`; the committed `biome-rules.json` has them).
