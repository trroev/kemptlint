import type { RuleList } from "./shape.ts"

const NURSERY =
  "Relies on a Biome nursery rule, which can change between minor versions, so kemptlint supports only the minors it was tested on."

const BROADER_ASSERTION =
  "Broader than the convention: it also flags safe widening, such as `string` to `string | number`."

const TYPED =
  "Needs type information, so oxlint runs with `oxlint-tsgolint` and follows TypeScript 7's tsconfig rules."

const OXLINT_NURSERY =
  "Relies on an oxlint nursery rule, so kemptlint supports only the minors it was tested on."

const FIXED_BY_LINT =
  "oxfmt doesn't sort these. `oxlint --fix` does, and `format` doesn't."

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

const biomeReactCompiler = { compilationMode: "infer" }

const reactFcMessage = "Type the props parameter instead."

/** The canonical rule list. The key is the id, and the fixture is found by it. */
export const conventions = {
  // Types
  "no-any": {
    title: "No `any`",
    biome: { lint: { "suspicious/noExplicitAny": true } },
    oxlint: { lint: { "typescript/no-explicit-any": true } },
  },
  "no-ts-ignore": {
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
  },
  "no-non-null-assertion": {
    title: "No non-null assertions (`!`)",
    biome: { lint: { "style/noNonNullAssertion": true } },
    oxlint: { lint: { "typescript/no-non-null-assertion": true } },
  },
  "type-not-interface": {
    title: "`type`, not `interface`",
    biome: {
      lint: { "style/useConsistentTypeDefinitions": { style: "type" } },
    },
    oxlint: { lint: { "typescript/consistent-type-definitions": "type" } },
  },
  "array-syntax": {
    title: "`T[]`, not `Array<T>`",
    biome: {
      lint: { "style/useConsistentArrayType": { syntax: "shorthand" } },
    },
    oxlint: { lint: { "typescript/array-type": { default: "array" } } },
  },
  "import-type": {
    title: "`import type` for types",
    biome: { lint: { "style/useImportType": true } },
    oxlint: {
      lint: {
        "typescript/consistent-type-imports": {
          disallowTypeAnnotations: false,
        },
      },
    },
  },
  "no-enum": {
    title: "No `enum`",
    biome: { lint: { "style/noEnum": true } },
    oxlint: {
      gap: "only a JS plugin can, and those are in alpha",
      line: {
        section: "TypeScript",
        text: "Use a union of string literals or an `as const` object, never an `enum`.",
      },
    },
  },
  "no-namespace": {
    title: "No `namespace`",
    biome: { lint: { "style/noNamespace": true } },
    oxlint: { lint: { "typescript/no-namespace": true } },
  },
  "no-react-fc": {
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
  },
  "exhaustive-switch": {
    title: "A `switch` over a union handles every case",
    biome: {
      lint: { "nursery/useExhaustiveSwitchCases": true },
      notes: [NURSERY],
    },
    oxlint: {
      lint: { "typescript/switch-exhaustiveness-check": true },
      notes: [TYPED],
    },
  },
  "no-unsafe-assertion": {
    title: "No unsafe `as`",
    biome: {
      lint: { "nursery/noUnsafeTypeAssertion": true },
      notes: [NURSERY, BROADER_ASSERTION],
    },
    oxlint: {
      lint: { "typescript/no-unsafe-type-assertion": true },
      notes: [TYPED],
    },
  },
  "return-types": {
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
  },
  "generic-names": {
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
  },
  "boolean-names": {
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
  },

  // Modules and files
  "no-default-export": {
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
  },
  "no-export-star": {
    title: "No `export *`",
    biome: { lint: { "performance/noReExportAll": true } },
    oxlint: { lint: { "oxc/no-barrel-file": { threshold: 0 } } },
  },
  "sorted-imports": {
    title:
      "Imports are grouped and sorted: types, React and Next, packages, local code",
    biome: { lint: { "assist/source/organizeImports": biomeImportOrder } },
    oxlint: { format: { sortImports: oxfmtImportOrder } },
  },
  "sorted-named-imports": {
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
  },
  "kebab-case-files": {
    title: "File names are kebab-case",
    biome: {
      lint: {
        "style/useFilenamingConvention": { filenameCases: ["kebab-case"] },
      },
    },
    oxlint: { lint: { "unicorn/filename-case": { case: "kebabCase" } } },
  },

  // Functions and logging
  "max-params": {
    title: "At most 3 parameters",
    biome: { lint: { "complexity/useMaxParams": { max: 3 } } },
    oxlint: { lint: { "eslint/max-params": { max: 3 } } },
  },
  "no-console": {
    title: "No `console`",
    biome: { lint: { "suspicious/noConsole": true } },
    oxlint: { lint: { "eslint/no-console": true } },
  },

  // Formatting
  "no-semicolons": {
    title: "No semicolons",
    biome: {
      format: { javascript: { formatter: { semicolons: "asNeeded" } } },
    },
    oxlint: { format: { semi: false } },
  },
  "double-quotes": {
    title: "Double quotes, in JSX too",
    biome: {
      format: {
        javascript: {
          formatter: { jsxQuoteStyle: "double", quoteStyle: "double" },
        },
      },
    },
    oxlint: { format: { jsxSingleQuote: false, singleQuote: false } },
  },
  "line-width": {
    title: "80 columns",
    biome: { format: { formatter: { lineWidth: 80 } } },
    oxlint: { format: { printWidth: 80 } },
  },
  "two-space-indent": {
    title: "2-space indent",
    biome: {
      format: { formatter: { indentStyle: "space", indentWidth: 2 } },
    },
    oxlint: { format: { tabWidth: 2, useTabs: false } },
  },
  "lf-line-endings": {
    title: "LF line endings",
    biome: { format: { formatter: { lineEnding: "lf" } } },
    oxlint: { format: { endOfLine: "lf" } },
  },
  "arrow-parens": {
    title: "Parentheses around every arrow function's parameters",
    biome: {
      format: { javascript: { formatter: { arrowParentheses: "always" } } },
    },
    oxlint: { format: { arrowParens: "always" } },
  },
  "trailing-commas": {
    title: "Trailing commas wherever they are allowed",
    biome: {
      format: { javascript: { formatter: { trailingCommas: "all" } } },
    },
    oxlint: { format: { trailingComma: "all" } },
  },

  // Async
  "no-floating-promises": {
    title: "Every promise is awaited or handled",
    biome: { lint: { "nursery/noFloatingPromises": true }, notes: [NURSERY] },
    oxlint: {
      lint: { "typescript/no-floating-promises": true },
      notes: [TYPED],
    },
  },
  "no-nested-promises": {
    title: "No `.then()` nested in another `.then()`",
    biome: { lint: { "suspicious/noNestedPromises": true } },
    oxlint: { lint: { "promise/no-nesting": true } },
  },

  // Errors
  "throw-only-errors": {
    title: "Throw only `Error` objects",
    biome: { lint: { "style/useThrowOnlyError": true } },
    oxlint: { lint: { "typescript/only-throw-error": true }, notes: [TYPED] },
  },
  "error-cause": {
    title: "An error thrown from a `catch` passes on its `cause`",
    biome: { lint: { "style/useErrorCause": true } },
    oxlint: { lint: { "eslint/preserve-caught-error": true } },
  },
  "error-message": {
    title: "Every `Error` has a message",
    biome: { lint: { "suspicious/useErrorMessage": true } },
    oxlint: { lint: { "unicorn/error-message": true } },
  },

  // Dead or wrong code
  "no-unused-expressions": {
    title: "No expressions whose result is unused",
    biome: { lint: { "suspicious/noUnusedExpressions": true } },
    oxlint: { lint: { "eslint/no-unused-expressions": true } },
  },
  "no-constant-conditions": {
    title: "No comparisons or fallbacks that always go the same way",
    biome: { lint: { "suspicious/noConstantBinaryExpressions": true } },
    oxlint: { lint: { "eslint/no-constant-binary-expression": true } },
  },
  "no-unnecessary-conditions": {
    title: "No checks the types show are unnecessary",
    biome: { lint: { "suspicious/noUnnecessaryConditions": true } },
    oxlint: {
      lint: { "typescript/no-unnecessary-condition": true },
      notes: [TYPED, OXLINT_NURSERY],
    },
  },
  "no-unused-instantiation": {
    title: "No `new` whose result is unused",
    biome: { lint: { "correctness/noUnusedInstantiation": true } },
    oxlint: { lint: { "eslint/no-new": true } },
  },
  "no-unassigned-variables": {
    title: "No variables that are read but never assigned",
    biome: { lint: { "suspicious/noUnassignedVariables": true } },
    oxlint: { lint: { "eslint/no-unassigned-vars": true } },
  },
  "no-evolving-types": {
    title: "No variables whose type changes as they are assigned",
    biome: { lint: { "suspicious/noEvolvingTypes": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "TypeScript",
        text: "Give a `let` a type when it's declared without a value.",
      },
    },
  },

  // Scope
  "no-shadow": {
    title: "No variables that shadow an outer one",
    biome: { lint: { "suspicious/noShadow": true } },
    oxlint: { lint: { "eslint/no-shadow": true } },
  },
  "no-param-reassign": {
    title: "No reassigned parameters",
    biome: { lint: { "style/noParameterAssign": true } },
    oxlint: { lint: { "eslint/no-param-reassign": true } },
  },
  "no-var": {
    title: "No `var`",
    biome: { lint: { "suspicious/noVar": true } },
    oxlint: { lint: { "eslint/no-var": true } },
  },

  // Dependencies
  "no-import-cycles": {
    title: "No import cycles",
    biome: { lint: { "suspicious/noImportCycles": true } },
    oxlint: { lint: { "import/no-cycle": true } },
  },
  "no-undeclared-dependencies": {
    title: "Every imported package is in `package.json`",
    biome: { lint: { "correctness/noUndeclaredDependencies": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "Naming and modules",
        text: "Every imported package is in the `package.json` nearest to the file.",
      },
    },
  },
  "no-duplicate-dependencies": {
    title: "No package listed twice in `package.json`",
    biome: { lint: { "suspicious/noDuplicateDependencies": true } },
    oxlint: {
      gap: "it doesn't lint `package.json`",
      line: {
        section: "Naming and modules",
        text: "No package is listed twice in one `package.json`.",
      },
    },
  },
  "no-dirname-global": {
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
  },

  // React and Next
  "no-nested-components": {
    title: "No components defined inside components",
    biome: { lint: { "correctness/noNestedComponentDefinitions": true } },
    oxlint: { lint: { "react/no-unstable-nested-components": true } },
  },
  "no-leaked-render": {
    title: "No `count && <Item />` that can render `0`",
    biome: { lint: { "suspicious/noLeakedRender": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "React",
        text: "Compare numbers before `&&` in JSX (`count > 0 && <Item />`), so it never renders `0`.",
      },
    },
  },
  "no-prop-mutation": {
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
  },
  "no-leaked-dollar": {
    title: "No stray `$` before a JSX expression",
    biome: { lint: { "suspicious/noJsxLeakedDollar": true } },
    oxlint: {
      gap: "no rule for it",
      line: {
        section: "React",
        text: "No stray `$` before a `{…}` in JSX.",
      },
    },
  },
  "no-unknown-attributes": {
    title: "No attributes React doesn't know",
    biome: { lint: { "suspicious/noUnknownAttribute": true } },
    oxlint: { lint: { "react/no-unknown-property": true } },
  },
  "react-compiler": {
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
  },
  "no-async-client-components": {
    title: "No async client components",
    biome: { lint: { "correctness/noNextAsyncClientComponent": true } },
    oxlint: {
      gap: "its rule only checks default exports",
      line: { section: "React", text: "Client components are never `async`." },
    },
  },

  // Accessibility and security
  "no-handlers-on-static-elements": {
    title: "No event handlers on elements that aren't interactive",
    biome: { lint: { "a11y/noNoninteractiveElementInteractions": true } },
    oxlint: {
      lint: { "jsx-a11y/no-noninteractive-element-interactions": true },
    },
  },
  "iframe-sandbox": {
    title: "Every `iframe` has a `sandbox`",
    biome: { lint: { "security/useIframeSandbox": true } },
    oxlint: { lint: { "react/iframe-missing-sandbox": true } },
  },

  // Readability
  "block-statements": {
    title: "Braces around every block",
    biome: { lint: { "style/useBlockStatements": true } },
    oxlint: { lint: { "eslint/curly": "all" } },
  },
  "no-nested-ternary": {
    title: "No nested ternaries",
    biome: { lint: { "style/noNestedTernary": true } },
    oxlint: { lint: { "eslint/no-nested-ternary": true } },
  },
} as const satisfies RuleList
