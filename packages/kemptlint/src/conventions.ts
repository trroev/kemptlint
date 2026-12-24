import type { RuleList } from "./shape.ts"

const NURSERY =
  "Relies on a Biome nursery rule, which can change between minor versions, so kemptlint supports only the minors it was tested on."

const BROADER_ASSERTION =
  "Broader than the convention: it also flags safe widening, such as `string` to `string | number`."

const TYPED =
  "Needs type information, so oxlint runs with `oxlint-tsgolint` and follows TypeScript 7's tsconfig rules."

const OXLINT_NURSERY =
  "Relies on an oxlint nursery rule, so kemptlint supports only the minors it was tested on."

const TYPED_ESLINT =
  "Needs type information, so it runs on TypeScript files only, and needs TypeScript 6 installed. TypeScript 7 can stay for `tsc`."

const FIXED_BY_LINT =
  "oxfmt doesn't sort these. `oxlint --fix` does, and `format` doesn't."

const PLUGIN =
  "Partly a GritQL plugin, which Biome can't turn off. See [Arrays](#arrays)."

/** One Biome action covers both import conventions. */
const biomeImportOrder = {
  groups: [
    { type: true },
    ":BLANK_LINE:",
    ["react", "react/**", "next", "next/**"],
    ":BLANK_LINE:",
    [":NODE:", ":PACKAGE:"],
    ":BLANK_LINE:",
    [":ALIAS:", ":PATH:"],
  ],
}

/** The same order. Type imports are split up, so that each group sorts alike in every toolchain. */
const oxfmtImportOrder = {
  customGroups: [
    {
      elementNamePattern: ["react", "react/**", "next", "next/**"],
      groupName: "react-next",
      modifiers: ["value"],
    },
  ],
  groups: [
    "type-builtin",
    { newlinesBetween: false },
    "type-external",
    { newlinesBetween: false },
    ["type-internal", "type-subpath"],
    { newlinesBetween: false },
    "type-parent",
    { newlinesBetween: false },
    ["type-sibling", "type-index"],
    "react-next",
    "value-builtin",
    { newlinesBetween: false },
    "value-external",
    ["value-internal", "value-subpath"],
    { newlinesBetween: false },
    "value-parent",
    { newlinesBetween: false },
    ["value-sibling", "value-index"],
    "unknown",
  ],
  internalPattern: ["~/", "@/"],
  newlinesBetween: true,
}

/** The same order again. The patterns here are regular expressions. */
const eslintImportOrder = {
  customGroups: [
    {
      elementNamePattern: ["^react$", "^react/", "^next$", "^next/"],
      groupName: "react-next",
      modifiers: ["value"],
    },
  ],
  groups: [
    "type-builtin",
    { newlinesBetween: 0 },
    "type-external",
    { newlinesBetween: 0 },
    ["type-internal", "type-subpath"],
    { newlinesBetween: 0 },
    "type-parent",
    { newlinesBetween: 0 },
    ["type-sibling", "type-index"],
    "react-next",
    "value-builtin",
    { newlinesBetween: 0 },
    "value-external",
    ["value-internal", "value-subpath"],
    { newlinesBetween: 0 },
    "value-parent",
    { newlinesBetween: 0 },
    ["value-sibling", "value-index"],
    "unknown",
  ],
  internalPattern: ["^~/", "^@/"],
  newlinesBetween: 1,
  type: "natural",
}

/** `isOpen`, or `IS_OPEN` for a constant. */
const BOOLEAN_NAME =
  "^_?((is|has|should|can|will|did|was|are|does)[A-Z0-9]|(IS|HAS|SHOULD|CAN|WILL|DID|WAS|ARE|DOES)_)"

const biomeReactCompiler = { compilationMode: "infer" }

/** An async function with a component's name. */
const CLIENT_COMPONENT = [
  "FunctionDeclaration[async=true][id.name=/^[A-Z]/]",
  "VariableDeclarator[id.name=/^[A-Z]/] > ArrowFunctionExpression[async=true]",
  "VariableDeclarator[id.name=/^[A-Z]/] > FunctionExpression[async=true]",
]

const reactFcMessage = "Type the props parameter instead."

/** The canonical rule list. The key is the id, and the fixture is found by it. */
export const conventions = {
  "no-any": {
    section: "Types",
    title: "No `any`",
    biome: { lint: { "suspicious/noExplicitAny": true } },
    oxlint: { lint: { "typescript/no-explicit-any": true } },
    eslint: { lint: { "@typescript-eslint/no-explicit-any": true } },
  },
  "no-ts-ignore": {
    section: "Types",
    title: "No `@ts-ignore`",
    biome: { lint: { "suspicious/noTsIgnore": true } },
    oxlint: {
      lint: {
        "typescript/ban-ts-comment": {
          "ts-check": false,
          "ts-expect-error": false,
          "ts-ignore": true,
          "ts-nocheck": false,
        },
      },
    },
    eslint: {
      lint: {
        "@typescript-eslint/ban-ts-comment": {
          "ts-check": false,
          "ts-expect-error": false,
          "ts-ignore": true,
          "ts-nocheck": false,
        },
      },
    },
  },
  "no-non-null-assertion": {
    section: "Types",
    title: "No non-null assertions (`!`)",
    biome: { lint: { "style/noNonNullAssertion": true } },
    oxlint: { lint: { "typescript/no-non-null-assertion": true } },
    eslint: { lint: { "@typescript-eslint/no-non-null-assertion": true } },
  },
  "type-not-interface": {
    section: "Types",
    title: "`type`, not `interface`",
    biome: {
      lint: { "style/useConsistentTypeDefinitions": { style: "type" } },
    },
    oxlint: { lint: { "typescript/consistent-type-definitions": "type" } },
    eslint: {
      lint: { "@typescript-eslint/consistent-type-definitions": "type" },
    },
  },
  "array-syntax": {
    section: "Types",
    title: "`T[]`, not `Array<T>`",
    biome: {
      lint: { "style/useConsistentArrayType": { syntax: "shorthand" } },
      notes: [PLUGIN],
      plugin: "array-syntax",
    },
    oxlint: { lint: { "typescript/array-type": { default: "array" } } },
    eslint: { lint: { "@typescript-eslint/array-type": { default: "array" } } },
  },
  "import-type": {
    section: "Types",
    title: "`import type` for types",
    biome: { lint: { "style/useImportType": true } },
    oxlint: {
      lint: {
        "typescript/consistent-type-imports": {
          disallowTypeAnnotations: false,
        },
      },
    },
    eslint: {
      lint: {
        "@typescript-eslint/consistent-type-imports": {
          disallowTypeAnnotations: false,
        },
      },
    },
  },
  "no-enum": {
    section: "Types",
    title: "No `enum`",
    biome: { lint: { "style/noEnum": true } },
    oxlint: {
      gap: "only a JS plugin can, and those are in alpha",
      line: {
        section: "TypeScript",
        text: "Use a union of string literals or an `as const` object, never an `enum`.",
      },
    },
    eslint: {
      lint: {
        "no-restricted-syntax": [
          {
            message: "Use a union of string literals or an `as const` object.",
            selector: "TSEnumDeclaration",
          },
        ],
      },
    },
  },
  "no-namespace": {
    section: "Types",
    title: "No `namespace`",
    biome: { lint: { "style/noNamespace": true } },
    oxlint: { lint: { "typescript/no-namespace": true } },
    eslint: { lint: { "@typescript-eslint/no-namespace": true } },
  },
  "no-react-fc": {
    section: "Types",
    title: "No `React.FC`",
    biome: {
      lint: {
        "style/noRestrictedTypes": {
          types: {
            FC: { message: reactFcMessage },
            FunctionComponent: { message: reactFcMessage },
            "React.FC": { message: reactFcMessage },
            "React.FunctionComponent": { message: reactFcMessage },
          },
        },
      },
    },
    oxlint: {
      lint: {
        "typescript/no-restricted-types": {
          types: {
            FC: reactFcMessage,
            FunctionComponent: reactFcMessage,
            "React.FC": reactFcMessage,
            "React.FunctionComponent": reactFcMessage,
          },
        },
      },
    },
    eslint: {
      lint: {
        "@typescript-eslint/no-restricted-types": {
          types: {
            FC: reactFcMessage,
            FunctionComponent: reactFcMessage,
            "React.FC": reactFcMessage,
            "React.FunctionComponent": reactFcMessage,
          },
        },
      },
    },
  },
  "exhaustive-switch": {
    section: "Types",
    title: "A `switch` over a union handles every case",
    biome: {
      lint: { "nursery/useExhaustiveSwitchCases": true },
      notes: [NURSERY],
    },
    oxlint: {
      lint: { "typescript/switch-exhaustiveness-check": true },
      notes: [TYPED],
    },
    eslint: {
      lint: { "@typescript-eslint/switch-exhaustiveness-check": true },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },
  "no-unsafe-assertion": {
    section: "Types",
    title: "No unsafe `as`",
    biome: {
      lint: { "nursery/noUnsafeTypeAssertion": true },
      notes: [NURSERY, BROADER_ASSERTION],
    },
    oxlint: {
      lint: { "typescript/no-unsafe-type-assertion": true },
      notes: [TYPED],
    },
    eslint: {
      lint: { "@typescript-eslint/no-unsafe-type-assertion": true },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },
  "return-types": {
    section: "Types",
    title: "Exported functions in `.ts` files declare their return type",
    files: ["**/*.ts"],
    biome: {
      gap: "its only rule covers every function, not just exported ones",
      line: {
        section: "TypeScript",
        text: "Declare return types on exported functions, components excepted.",
      },
    },
    oxlint: {
      lint: {
        // Otherwise it also reports `any` parameters, which is another convention.
        "typescript/explicit-module-boundary-types": {
          allowArgumentsExplicitlyTypedAsAny: true,
        },
      },
    },
    eslint: {
      lint: {
        // Otherwise it also reports `any` parameters, which is another convention.
        "@typescript-eslint/explicit-module-boundary-types": {
          allowArgumentsExplicitlyTypedAsAny: true,
        },
      },
    },
  },
  "generic-names": {
    section: "Types",
    title: "Generics are named `T` or `TName`",
    biome: {
      lint: {
        "style/useNamingConvention": {
          conventions: [
            {
              selector: { kind: "typeParameter" },
              match: "T(?:[A-Z][A-Za-z0-9]*)?",
            },
            // Without a catch-all, the rule's default conventions apply too.
            { match: ".*" },
          ],
        },
      },
    },
    oxlint: {
      gap: "only a JS plugin can, and those are in alpha",
      line: {
        section: "Naming and modules",
        text: "Generics are named `T` or `TName`.",
      },
    },
    eslint: {
      lint: {
        "@typescript-eslint/naming-convention": [
          {
            custom: { match: true, regex: "^T([A-Z][A-Za-z0-9]*)?$" },
            format: null,
            selector: "typeParameter",
          },
        ],
      },
    },
  },
  "boolean-names": {
    section: "Types",
    title: "Booleans read as questions (`isOpen`, `hasError`)",
    biome: {
      gap: "needs type information",
      line: {
        section: "Naming and modules",
        text: "Booleans read as questions (`isOpen`, `hasError`).",
      },
    },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "Naming and modules",
        text: "Booleans read as questions (`isOpen`, `hasError`).",
      },
    },
    eslint: {
      lint: {
        "@typescript-eslint/naming-convention": [
          {
            custom: { match: true, regex: BOOLEAN_NAME },
            format: null,
            selector: ["variable", "parameter"],
            types: ["boolean"],
          },
          // `const { data, loading } = …` and component props: the name is someone else's.
          {
            format: null,
            modifiers: ["destructured"],
            selector: ["variable", "parameter"],
            types: ["boolean"],
          },
        ],
      },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },

  "no-default-export": {
    section: "Modules and files",
    title: "No default exports, except where a framework needs one",
    exempt: [
      { files: ["**/*.config.*", "**/*.stories.*", "**/.storybook/**"] },
      {
        files: [
          "**/app/**/{page,layout,loading,error,not-found,template,default,global-error,forbidden,unauthorized}.{ts,tsx,js,jsx}",
          "**/app/**/{sitemap,robots,manifest,icon,apple-icon,opengraph-image,twitter-image}.{ts,tsx,js,jsx}",
          "**/{middleware,proxy}.{ts,js}",
        ],
        layer: "next",
      },
    ],
    biome: { lint: { "style/noDefaultExport": true } },
    oxlint: { lint: { "import/no-default-export": true } },
    eslint: { lint: { "import-x/no-default-export": true } },
  },
  "no-export-star": {
    section: "Modules and files",
    title: "No `export *`",
    biome: { lint: { "performance/noReExportAll": true } },
    oxlint: { lint: { "oxc/no-barrel-file": { threshold: 0 } } },
    eslint: { lint: { "import-x/avoid-re-export-all": true } },
  },
  "sorted-imports": {
    section: "Modules and files",
    title:
      "Imports are grouped and sorted: types, React and Next, packages, local code",
    biome: { lint: { "assist/source/organizeImports": biomeImportOrder } },
    oxlint: { format: { sortImports: oxfmtImportOrder } },
    eslint: { lint: { "perfectionist/sort-imports": eslintImportOrder } },
  },
  "sorted-named-imports": {
    section: "Modules and files",
    title: "Named imports are sorted",
    biome: { lint: { "assist/source/organizeImports": biomeImportOrder } },
    oxlint: {
      lint: {
        "eslint/sort-imports": {
          ignoreCase: true,
          ignoreDeclarationSort: true,
        },
      },
      notes: [FIXED_BY_LINT],
    },
    eslint: {
      lint: { "perfectionist/sort-named-imports": { type: "natural" } },
    },
  },
  "kebab-case-files": {
    section: "Modules and files",
    title: "File names are kebab-case",
    biome: {
      lint: {
        "style/useFilenamingConvention": { filenameCases: ["kebab-case"] },
      },
    },
    oxlint: { lint: { "unicorn/filename-case": { case: "kebabCase" } } },
    eslint: {
      lint: {
        "unicorn/filename-case": { case: "kebabCase", checkDirectories: false },
      },
    },
  },

  "max-params": {
    section: "Functions and logging",
    title: "At most 3 parameters",
    biome: { lint: { "complexity/useMaxParams": { max: 3 } } },
    oxlint: { lint: { "eslint/max-params": { max: 3 } } },
    eslint: { lint: { "max-params": { max: 3 } } },
  },
  "no-console": {
    section: "Functions and logging",
    title: "No `console`",
    biome: { lint: { "suspicious/noConsole": true } },
    oxlint: { lint: { "eslint/no-console": true } },
    eslint: { lint: { "no-console": true } },
  },

  "no-semicolons": {
    section: "Formatting",
    title: "No semicolons",
    biome: {
      format: { javascript: { formatter: { semicolons: "asNeeded" } } },
    },
    oxlint: { format: { semi: false } },
    eslint: { format: { semi: false } },
  },
  "double-quotes": {
    section: "Formatting",
    title: "Double quotes, in JSX too",
    biome: {
      format: {
        javascript: {
          formatter: { jsxQuoteStyle: "double", quoteStyle: "double" },
        },
      },
    },
    oxlint: { format: { jsxSingleQuote: false, singleQuote: false } },
    eslint: { format: { jsxSingleQuote: false, singleQuote: false } },
  },
  "line-width": {
    section: "Formatting",
    title: "80 columns",
    biome: { format: { formatter: { lineWidth: 80 } } },
    oxlint: { format: { printWidth: 80 } },
    eslint: { format: { printWidth: 80 } },
  },
  "two-space-indent": {
    section: "Formatting",
    title: "2-space indent",
    biome: {
      format: { formatter: { indentStyle: "space", indentWidth: 2 } },
    },
    oxlint: { format: { tabWidth: 2, useTabs: false } },
    eslint: { format: { tabWidth: 2, useTabs: false } },
  },
  "lf-line-endings": {
    section: "Formatting",
    title: "LF line endings",
    biome: { format: { formatter: { lineEnding: "lf" } } },
    oxlint: { format: { endOfLine: "lf" } },
    eslint: { format: { endOfLine: "lf" } },
  },
  "arrow-parens": {
    section: "Formatting",
    title: "Parentheses around every arrow function's parameters",
    biome: {
      format: { javascript: { formatter: { arrowParentheses: "always" } } },
    },
    oxlint: { format: { arrowParens: "always" } },
    eslint: { format: { arrowParens: "always" } },
  },
  "trailing-commas": {
    section: "Formatting",
    title:
      "Trailing commas in multi-line lists, except function arguments and parameters",
    biome: {
      format: { javascript: { formatter: { trailingCommas: "es5" } } },
    },
    oxlint: { format: { trailingComma: "es5" } },
    eslint: { format: { trailingComma: "es5" } },
  },

  "no-floating-promises": {
    section: "Async",
    title: "Every promise is awaited or handled",
    biome: { lint: { "nursery/noFloatingPromises": true }, notes: [NURSERY] },
    oxlint: {
      lint: { "typescript/no-floating-promises": true },
      notes: [TYPED],
    },
    eslint: {
      lint: { "@typescript-eslint/no-floating-promises": true },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },
  "no-nested-promises": {
    section: "Async",
    title: "No `.then()` nested in another `.then()`",
    biome: { lint: { "suspicious/noNestedPromises": true } },
    oxlint: { lint: { "promise/no-nesting": true } },
    eslint: { lint: { "promise/no-nesting": true } },
  },

  "throw-only-errors": {
    section: "Errors",
    title: "Throw only `Error` objects",
    biome: { lint: { "style/useThrowOnlyError": true } },
    oxlint: { lint: { "typescript/only-throw-error": true }, notes: [TYPED] },
    eslint: {
      lint: { "@typescript-eslint/only-throw-error": true },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },
  "error-cause": {
    section: "Errors",
    title: "An error thrown from a `catch` passes on its `cause`",
    biome: { lint: { "style/useErrorCause": true } },
    oxlint: { lint: { "eslint/preserve-caught-error": true } },
    eslint: { lint: { "preserve-caught-error": true } },
  },
  "error-message": {
    section: "Errors",
    title: "Every `Error` has a message",
    biome: { lint: { "suspicious/useErrorMessage": true } },
    oxlint: { lint: { "unicorn/error-message": true } },
    eslint: { lint: { "unicorn/error-message": true } },
  },

  "no-unused-expressions": {
    section: "Dead or wrong code",
    title: "No expressions whose result is unused",
    biome: { lint: { "suspicious/noUnusedExpressions": true } },
    oxlint: { lint: { "eslint/no-unused-expressions": true } },
    eslint: { lint: { "@typescript-eslint/no-unused-expressions": true } },
  },
  "no-constant-conditions": {
    section: "Dead or wrong code",
    title: "No comparisons or fallbacks that always go the same way",
    biome: { lint: { "suspicious/noConstantBinaryExpressions": true } },
    oxlint: { lint: { "eslint/no-constant-binary-expression": true } },
    eslint: { lint: { "no-constant-binary-expression": true } },
  },
  "no-unnecessary-conditions": {
    section: "Dead or wrong code",
    title: "No checks the types show are unnecessary",
    biome: { lint: { "suspicious/noUnnecessaryConditions": true } },
    oxlint: {
      lint: { "typescript/no-unnecessary-condition": true },
      notes: [TYPED, OXLINT_NURSERY],
    },
    eslint: {
      lint: { "@typescript-eslint/no-unnecessary-condition": true },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },
  "no-unused-instantiation": {
    section: "Dead or wrong code",
    title: "No `new` whose result is unused",
    biome: { lint: { "correctness/noUnusedInstantiation": true } },
    oxlint: { lint: { "eslint/no-new": true } },
    eslint: { lint: { "no-new": true } },
  },
  "no-unassigned-variables": {
    section: "Dead or wrong code",
    title: "No variables that are read but never assigned",
    biome: { lint: { "suspicious/noUnassignedVariables": true } },
    oxlint: { lint: { "eslint/no-unassigned-vars": true } },
    eslint: { lint: { "no-unassigned-vars": true } },
  },
  "no-evolving-types": {
    section: "Dead or wrong code",
    title: "No variables whose type changes as they are assigned",
    biome: { lint: { "suspicious/noEvolvingTypes": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "TypeScript",
        text: "Give a `let` a type when it's declared without a value.",
      },
    },
    eslint: {
      lint: {
        "no-restricted-syntax": [
          {
            message:
              "Give this `let` a type or a value, so its type can't change.",
            selector:
              ":not(ForInStatement, ForOfStatement) > VariableDeclaration[kind='let'][declare!=true] > VariableDeclarator[init=null]:not([id.typeAnnotation])",
          },
        ],
      },
      typescriptOnly: true,
    },
  },

  "no-shadow": {
    section: "Scope",
    title: "No variables that shadow an outer one",
    biome: { lint: { "suspicious/noShadow": true } },
    oxlint: { lint: { "eslint/no-shadow": true } },
    eslint: { lint: { "@typescript-eslint/no-shadow": true } },
  },
  "no-param-reassign": {
    section: "Scope",
    title: "No reassigned parameters",
    biome: { lint: { "style/noParameterAssign": true } },
    oxlint: { lint: { "eslint/no-param-reassign": true } },
    eslint: { lint: { "no-param-reassign": true } },
  },
  "no-var": {
    section: "Scope",
    title: "No `var`",
    biome: { lint: { "suspicious/noVar": true } },
    oxlint: { lint: { "eslint/no-var": true } },
    eslint: { lint: { "no-var": true } },
  },

  "no-import-cycles": {
    section: "Dependencies",
    title: "No import cycles",
    biome: { lint: { "suspicious/noImportCycles": true } },
    oxlint: { lint: { "import/no-cycle": true } },
    eslint: { lint: { "import-x/no-cycle": true } },
  },
  "no-undeclared-dependencies": {
    section: "Dependencies",
    title: "Every imported package is in `package.json`",
    biome: { lint: { "correctness/noUndeclaredDependencies": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "Naming and modules",
        text: "Every imported package is in the `package.json` nearest to the file.",
      },
    },
    eslint: {
      lint: {
        "import-x/no-extraneous-dependencies": { includeTypes: true },
        // The rule above skips packages that aren't installed. Only bare names count here.
        "import-x/no-unresolved": { ignore: ["^[.~#/]", "^@/", ":"] },
      },
    },
  },
  "no-duplicate-dependencies": {
    section: "Dependencies",
    title: "No package listed twice in `package.json`",
    biome: { lint: { "suspicious/noDuplicateDependencies": true } },
    oxlint: {
      gap: "it doesn't lint `package.json`",
      line: {
        section: "Naming and modules",
        text: "No package is listed twice in one `package.json`.",
      },
    },
    eslint: { lint: { "package-json/unique-dependencies": true } },
  },
  "no-dirname-global": {
    section: "Dependencies",
    title: "`import.meta.dirname`, not `__dirname`",
    exempt: [{ files: ["**/*.{cjs,cts}"] }],
    biome: { lint: { "correctness/noGlobalDirnameFilename": true } },
    oxlint: {
      lint: {
        "eslint/no-restricted-globals": {
          __dirname: "Use import.meta.dirname.",
          __filename: "Use import.meta.filename.",
        },
      },
    },
    eslint: {
      lint: {
        "no-restricted-globals": {
          __dirname: "Use import.meta.dirname.",
          __filename: "Use import.meta.filename.",
        },
      },
    },
  },

  "no-nested-components": {
    section: "React and Next",
    title: "No components defined inside components",
    biome: { lint: { "correctness/noNestedComponentDefinitions": true } },
    oxlint: { lint: { "react/no-unstable-nested-components": true } },
    eslint: { lint: { "@eslint-react/no-nested-component-definitions": true } },
  },
  "no-leaked-render": {
    section: "React and Next",
    title: "No `count && <Item />` that can render `0`",
    biome: { lint: { "suspicious/noLeakedRender": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "React",
        text: "Compare numbers before `&&` in JSX (`count > 0 && <Item />`), so it never renders `0`.",
      },
    },
    eslint: {
      lint: { "@eslint-react/no-leaked-conditional-rendering": true },
      notes: [TYPED_ESLINT],
      typescriptOnly: true,
    },
  },
  "no-prop-mutation": {
    section: "React and Next",
    title: "No assignments to props",
    biome: {
      // The first rule misses arrow functions, which the compiler catches.
      lint: {
        "correctness/noReactPropAssignments": true,
        "nursery/useReactCompiler": biomeReactCompiler,
      },
      notes: [NURSERY],
    },
    oxlint: { lint: { "react/immutability": true } },
    eslint: { lint: { "react-hooks/immutability": true } },
  },
  "no-leaked-dollar": {
    section: "React and Next",
    title: "No stray `$` before a JSX expression",
    biome: { lint: { "suspicious/noJsxLeakedDollar": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "React",
        text: "No stray `$` before a `{…}` in JSX.",
      },
    },
    eslint: { lint: { "@eslint-react/jsx-no-leaked-dollar": true } },
  },
  "no-unknown-attributes": {
    section: "React and Next",
    title: "No attributes React doesn't know",
    biome: { lint: { "suspicious/noUnknownAttribute": true } },
    oxlint: { lint: { "react/no-unknown-property": true } },
    eslint: { lint: { "@eslint-react/dom-no-unknown-property": true } },
  },
  "react-compiler": {
    section: "React and Next",
    title:
      "Components and hooks follow the Rules of React, as the React Compiler checks them",
    biome: {
      lint: { "nursery/useReactCompiler": biomeReactCompiler },
      notes: [NURSERY],
    },
    oxlint: {
      lint: {
        "react/error-boundaries": true,
        "react/globals": true,
        "react/immutability": true,
        "react/preserve-manual-memoization": true,
        "react/purity": true,
        "react/refs": true,
        "react/rules-of-hooks": true,
        "react/set-state-in-effect": true,
        "react/set-state-in-render": true,
        "react/static-components": true,
        "react/use-memo": true,
      },
    },
    eslint: {
      lint: {
        "react-hooks/error-boundaries": true,
        "react-hooks/globals": true,
        "react-hooks/immutability": true,
        "react-hooks/preserve-manual-memoization": true,
        "react-hooks/purity": true,
        "react-hooks/refs": true,
        "react-hooks/rules-of-hooks": true,
        "react-hooks/set-state-in-effect": true,
        "react-hooks/set-state-in-render": true,
        "react-hooks/static-components": true,
        "react-hooks/use-memo": true,
      },
    },
  },
  "no-async-client-components": {
    section: "React and Next",
    title: "No async client components",
    biome: { lint: { "correctness/noNextAsyncClientComponent": true } },
    oxlint: {
      gap: "its rule only checks default exports",
      line: { section: "React", text: "Client components are never `async`." },
    },
    eslint: {
      lint: {
        "no-restricted-syntax": [
          {
            message: "Client components can't be `async`.",
            selector: CLIENT_COMPONENT.map(
              (component) =>
                `Program:has(> ExpressionStatement[directive='use client']) ${component}`
            ).join(", "),
          },
        ],
      },
    },
  },

  "no-handlers-on-static-elements": {
    section: "Accessibility and security",
    title: "No event handlers on elements that aren't interactive",
    biome: { lint: { "a11y/noNoninteractiveElementInteractions": true } },
    oxlint: {
      lint: { "jsx-a11y/no-noninteractive-element-interactions": true },
    },
    eslint: {
      lint: { "jsx-a11y-x/no-noninteractive-element-interactions": true },
    },
  },
  "iframe-sandbox": {
    section: "Accessibility and security",
    title: "Every `iframe` has a `sandbox`",
    biome: { lint: { "security/useIframeSandbox": true } },
    oxlint: { lint: { "react/iframe-missing-sandbox": true } },
    eslint: { lint: { "@eslint-react/dom-no-missing-iframe-sandbox": true } },
  },

  "block-statements": {
    section: "Readability",
    title: "Braces around every block",
    biome: { lint: { "style/useBlockStatements": true } },
    oxlint: { lint: { "eslint/curly": "all" } },
    eslint: { lint: { curly: "all" } },
  },
  "no-nested-ternary": {
    section: "Readability",
    title: "No nested ternaries",
    biome: { lint: { "style/noNestedTernary": true } },
    oxlint: { lint: { "eslint/no-nested-ternary": true } },
    eslint: { lint: { "no-nested-ternary": true } },
  },
} as const satisfies RuleList
