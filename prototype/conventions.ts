// PROTOTYPE - 12 conventions picked to stress the shape, not the real list.
// The key is the id, and the fixture is found by it: consumer/src/<id>.ts(x)
import type { Convention } from './shape.ts'

const biomeImportOrder = {
  groups: [
    { type: true }, ':BLANK_LINE:', ['react', 'react/**', 'next', 'next/**'], ':BLANK_LINE:',
    [':NODE:', ':PACKAGE:'], ':BLANK_LINE:', [':ALIAS:', ':PATH:'],
  ],
}
const tight = { newlinesBetween: false }
const tight0 = { newlinesBetween: 0 }

export const conventions = {
  'no-any': {
    title: 'No `any`',
    biome: { lint: { 'suspicious/noExplicitAny': true } },
    ox: { lint: { 'typescript/no-explicit-any': true } },
    eslint: { lint: { '@typescript-eslint/no-explicit-any': true } },
  },
  'no-enum': {
    title: 'No `enum`',
    biome: { lint: { 'style/noEnum': true } },
    ox: { gap: 'no native rule' },
    eslint: { lint: { 'no-restricted-syntax': [{ selector: 'TSEnumDeclaration', message: 'Use a union.' }] } },
  },
  'max-params': {
    title: 'At most 3 parameters',
    biome: { lint: { 'complexity/useMaxParams': { max: 3 } } },
    ox: { lint: { 'eslint/max-params': [{ max: 3 }] } },
    eslint: { lint: { '@typescript-eslint/max-params': [{ max: 3 }] } },
  },
  'exhaustive-switch': {
    title: 'Switches over a union handle every case',
    biome: { lint: { 'nursery/useExhaustiveSwitchCases': true }, notes: ['nursery'] },
    ox: { lint: { 'typescript/switch-exhaustiveness-check': true }, notes: ['type-aware'] },
    eslint: { lint: { '@typescript-eslint/switch-exhaustiveness-check': true }, notes: ['type-aware', 'needs TypeScript below 6.1'] },
  },
  'return-types': {
    title: 'Exported functions declare their return type',
    files: ['**/*.ts'],
    biome: { gap: 'only a rule for all functions' },
    ox: { lint: { 'typescript/explicit-module-boundary-types': [{ allowArgumentsExplicitlyTypedAsAny: true }] } },
    eslint: { lint: { '@typescript-eslint/explicit-module-boundary-types': [{ allowArgumentsExplicitlyTypedAsAny: true }] } },
  },
  'generic-names': {
    title: 'Generics are `T` or `TName`',
    biome: { lint: { 'style/useNamingConvention': { conventions: [
      { selector: { kind: 'typeParameter' }, match: 'T(?:[A-Z][A-Za-z0-9]*)?' }, { match: '.*' }] } } },
    ox: { gap: 'no native rule' },
    eslint: { lint: { '@typescript-eslint/naming-convention': [
      { selector: 'typeParameter', format: ['PascalCase'], custom: { regex: '^T([A-Z]|$)', match: true } }] } },
  },
  'boolean-names': {
    title: 'Booleans read as questions',
    biome: { gap: 'needs type information' },
    ox: { gap: 'no native rule' },
    eslint: { lint: { '@typescript-eslint/naming-convention': [
      { selector: ['variable', 'parameter'], types: ['boolean'], format: ['PascalCase'], prefix: ['is', 'has', 'should', 'can'] }] },
      notes: ['type-aware', 'needs TypeScript below 6.1'] },
  },
  'no-default-export': {
    title: 'No default exports',
    exempt: [
      { files: ['**/*.config.*', '**/*.stories.*', '**/.storybook/**'] },
      { files: ['**/app/**/{page,layout,loading,error}.tsx'], layer: 'next' },
    ],
    biome: { lint: { 'style/noDefaultExport': true } },
    ox: { lint: { 'import/no-default-export': true } },
    eslint: { lint: { 'no-restricted-exports': [{ restrictDefaultExports: { direct: true, named: true, defaultFrom: true, namedFrom: true, namespaceFrom: true } }] } },
  },
  'no-nested-components': {
    title: 'No components defined inside components',
    biome: { lint: { 'correctness/noNestedComponentDefinitions': true } },
    ox: { lint: { 'react/no-unstable-nested-components': true } },
    eslint: { lint: { '@eslint-react/no-nested-component-definitions': true } },
  },
  'sorted-imports': {
    title: 'Imports are grouped and sorted',
    biome: { lint: { 'assist/source/organizeImports': biomeImportOrder } },
    ox: { format: { sortImports: {
      customGroups: [{ groupName: 'react-next', modifiers: ['value'], elementNamePattern: ['react', 'react/**', 'next', 'next/**'] }],
      groups: [
        'type-builtin', tight, 'type-external', tight, ['type-internal', 'type-subpath'], tight, 'type-parent', tight, ['type-sibling', 'type-index'],
        'react-next', 'value-builtin', tight, 'value-external',
        ['value-internal', 'value-subpath'], tight, 'value-parent', tight, ['value-sibling', 'value-index'], 'unknown',
      ],
      internalPattern: ['~/', '@/'], newlinesBetween: true } } },
    eslint: { lint: { 'perfectionist/sort-imports': [{ type: 'natural', newlinesBetween: 1,
      customGroups: [{ groupName: 'react-next', modifiers: ['value'], elementNamePattern: ['^react$', '^react/', '^next$', '^next/'] }],
      groups: [
        'type-builtin', tight0, 'type-external', tight0, ['type-internal', 'type-subpath'], tight0, 'type-parent', tight0, ['type-sibling', 'type-index'],
        'react-next', 'value-builtin', tight0, 'value-external',
        ['value-internal', 'value-subpath'], tight0, 'value-parent', tight0, ['value-sibling', 'value-index'], 'unknown',
      ],
      internalPattern: ['^@/', '^~/'] }] } },
  },
  'sorted-named-imports': {
    title: 'Named imports are sorted',
    biome: { lint: { 'assist/source/organizeImports': biomeImportOrder } }, // same action as above, on purpose
    ox: { gap: 'oxfmt has no option' },
    eslint: { lint: { 'perfectionist/sort-named-imports': [{ type: 'natural' }] } },
  },
  'no-semicolons': {
    title: 'No semicolons',
    biome: { format: { javascript: { formatter: { semicolons: 'asNeeded' } } } },
    ox: { format: { semi: false } },
    eslint: { format: { semi: false } },
  },
} satisfies Record<string, Convention>
