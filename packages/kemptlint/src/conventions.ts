import type { RuleList } from "./shape.ts"

const NURSERY =
  "Relies on a Biome nursery rule, which can change between minor versions, so kemptlint supports only the minors it was tested on."

const BROADER_ASSERTION =
  "Broader than the convention: it also flags safe widening, such as `string` to `string | number`."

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

const biomeReactCompiler = { compilationMode: "infer" }

const reactFcMessage = "Type the props parameter instead."

/** The canonical rule list. The key is the id, and the fixture is found by it. */
export const conventions = {
  // Types
  "no-any": {
    title: "No `any`",
    biome: { lint: { "suspicious/noExplicitAny": true } },
  },
  "no-ts-ignore": {
    title: "No `@ts-ignore`",
    biome: { lint: { "suspicious/noTsIgnore": true } },
  },
  "no-non-null-assertion": {
    title: "No non-null assertions (`!`)",
    biome: { lint: { "style/noNonNullAssertion": true } },
  },
  "type-not-interface": {
    title: "`type`, not `interface`",
    biome: {
      lint: { "style/useConsistentTypeDefinitions": { style: "type" } },
    },
  },
  "array-syntax": {
    title: "`T[]`, not `Array<T>`",
    biome: {
      lint: { "style/useConsistentArrayType": { syntax: "shorthand" } },
    },
  },
  "import-type": {
    title: "`import type` for types",
    biome: { lint: { "style/useImportType": true } },
  },
  "no-enum": {
    title: "No `enum`",
    biome: { lint: { "style/noEnum": true } },
  },
  "no-namespace": {
    title: "No `namespace`",
    biome: { lint: { "style/noNamespace": true } },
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
  },
  "exhaustive-switch": {
    title: "A `switch` over a union handles every case",
    biome: {
      lint: { "nursery/useExhaustiveSwitchCases": true },
      notes: [NURSERY],
    },
  },
  "no-unsafe-assertion": {
    title: "No unsafe `as`",
    biome: {
      lint: { "nursery/noUnsafeTypeAssertion": true },
      notes: [NURSERY, BROADER_ASSERTION],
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
  },
  "no-export-star": {
    title: "No `export *`",
    biome: { lint: { "performance/noReExportAll": true } },
  },
  "sorted-imports": {
    title:
      "Imports are grouped and sorted: types, React and Next, packages, local code",
    biome: { lint: { "assist/source/organizeImports": biomeImportOrder } },
  },
  "sorted-named-imports": {
    title: "Named imports are sorted",
    biome: { lint: { "assist/source/organizeImports": biomeImportOrder } },
  },
  "kebab-case-files": {
    title: "File names are kebab-case",
    biome: {
      lint: {
        "style/useFilenamingConvention": { filenameCases: ["kebab-case"] },
      },
    },
  },

  // Functions and logging
  "max-params": {
    title: "At most 3 parameters",
    biome: { lint: { "complexity/useMaxParams": { max: 3 } } },
  },
  "no-console": {
    title: "No `console`",
    biome: { lint: { "suspicious/noConsole": true } },
  },

  // Formatting
  "no-semicolons": {
    title: "No semicolons",
    biome: {
      format: { javascript: { formatter: { semicolons: "asNeeded" } } },
    },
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
  },
  "line-width": {
    title: "80 columns",
    biome: { format: { formatter: { lineWidth: 80 } } },
  },
  "two-space-indent": {
    title: "2-space indent",
    biome: {
      format: { formatter: { indentStyle: "space", indentWidth: 2 } },
    },
  },
  "lf-line-endings": {
    title: "LF line endings",
    biome: { format: { formatter: { lineEnding: "lf" } } },
  },
  "arrow-parens": {
    title: "Parentheses around every arrow function's parameters",
    biome: {
      format: { javascript: { formatter: { arrowParentheses: "always" } } },
    },
  },
  "trailing-commas": {
    title: "Trailing commas wherever they are allowed",
    biome: {
      format: { javascript: { formatter: { trailingCommas: "all" } } },
    },
  },

  // Async
  "no-floating-promises": {
    title: "Every promise is awaited or handled",
    biome: { lint: { "nursery/noFloatingPromises": true }, notes: [NURSERY] },
  },
  "no-nested-promises": {
    title: "No `.then()` nested in another `.then()`",
    biome: { lint: { "suspicious/noNestedPromises": true } },
  },

  // Errors
  "throw-only-errors": {
    title: "Throw only `Error` objects",
    biome: { lint: { "style/useThrowOnlyError": true } },
  },
  "error-cause": {
    title: "An error thrown from a `catch` passes on its `cause`",
    biome: { lint: { "style/useErrorCause": true } },
  },
  "error-message": {
    title: "Every `Error` has a message",
    biome: { lint: { "suspicious/useErrorMessage": true } },
  },

  // Dead or wrong code
  "no-unused-expressions": {
    title: "No expressions whose result is unused",
    biome: { lint: { "suspicious/noUnusedExpressions": true } },
  },
  "no-constant-conditions": {
    title: "No comparisons or fallbacks that always go the same way",
    biome: { lint: { "suspicious/noConstantBinaryExpressions": true } },
  },
  "no-unnecessary-conditions": {
    title: "No checks the types show are unnecessary",
    biome: { lint: { "suspicious/noUnnecessaryConditions": true } },
  },
  "no-unused-instantiation": {
    title: "No `new` whose result is unused",
    biome: { lint: { "correctness/noUnusedInstantiation": true } },
  },
  "no-unassigned-variables": {
    title: "No variables that are read but never assigned",
    biome: { lint: { "suspicious/noUnassignedVariables": true } },
  },
  "no-evolving-types": {
    title: "No variables whose type changes as they are assigned",
    biome: { lint: { "suspicious/noEvolvingTypes": true } },
  },

  // Scope
  "no-shadow": {
    title: "No variables that shadow an outer one",
    biome: { lint: { "suspicious/noShadow": true } },
  },
  "no-param-reassign": {
    title: "No reassigned parameters",
    biome: { lint: { "style/noParameterAssign": true } },
  },
  "no-var": {
    title: "No `var`",
    biome: { lint: { "suspicious/noVar": true } },
  },

  // Dependencies
  "no-import-cycles": {
    title: "No import cycles",
    biome: { lint: { "suspicious/noImportCycles": true } },
  },
  "no-undeclared-dependencies": {
    title: "Every imported package is in `package.json`",
    biome: { lint: { "correctness/noUndeclaredDependencies": true } },
  },
  "no-duplicate-dependencies": {
    title: "No package listed twice in `package.json`",
    biome: { lint: { "suspicious/noDuplicateDependencies": true } },
  },
  "no-dirname-global": {
    title: "`import.meta.dirname`, not `__dirname`",
    biome: { lint: { "correctness/noGlobalDirnameFilename": true } },
  },

  // React and Next
  "no-nested-components": {
    title: "No components defined inside components",
    biome: { lint: { "correctness/noNestedComponentDefinitions": true } },
  },
  "no-leaked-render": {
    title: "No `count && <Item />` that can render `0`",
    biome: { lint: { "suspicious/noLeakedRender": true } },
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
  },
  "no-leaked-dollar": {
    title: "No stray `$` before a JSX expression",
    biome: { lint: { "suspicious/noJsxLeakedDollar": true } },
  },
  "no-unknown-attributes": {
    title: "No attributes React doesn't know",
    biome: { lint: { "suspicious/noUnknownAttribute": true } },
  },
  "react-compiler": {
    title:
      "Components and hooks follow the Rules of React, as the React Compiler checks them",
    biome: {
      lint: { "nursery/useReactCompiler": biomeReactCompiler },
      notes: [NURSERY],
    },
  },
  "no-async-client-components": {
    title: "No async client components",
    biome: { lint: { "correctness/noNextAsyncClientComponent": true } },
  },

  // Accessibility and security
  "no-handlers-on-static-elements": {
    title: "No event handlers on elements that aren't interactive",
    biome: { lint: { "a11y/noNoninteractiveElementInteractions": true } },
  },
  "iframe-sandbox": {
    title: "Every `iframe` has a `sandbox`",
    biome: { lint: { "security/useIframeSandbox": true } },
  },

  // Readability
  "block-statements": {
    title: "Braces around every block",
    biome: { lint: { "style/useBlockStatements": true } },
  },
  "no-nested-ternary": {
    title: "No nested ternaries",
    biome: { lint: { "style/noNestedTernary": true } },
  },
} as const satisfies RuleList
