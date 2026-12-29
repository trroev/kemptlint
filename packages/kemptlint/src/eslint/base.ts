import type { Linter } from "eslint"

import js from "@eslint/js"
import react from "@eslint-react/eslint-plugin"
import prettier from "eslint-config-prettier"
import { importX } from "eslint-plugin-import-x"
import jsxA11y from "eslint-plugin-jsx-a11y-x"
import packageJson from "eslint-plugin-package-json"
import perfectionist from "eslint-plugin-perfectionist"
import promise from "eslint-plugin-promise"
import reactHooks from "eslint-plugin-react-hooks"
import unicorn from "eslint-plugin-unicorn"
import globals from "globals"
import tseslint from "typescript-eslint"

import { conventions } from "../conventions.ts"
import { eslintParts } from "../generate.ts"
import { CODE, COMMONJS, JAVASCRIPT } from "./files.ts"
import { EXTENSIONS, resolver } from "./resolver.ts"

const { javascript, overrides, rules } = eslintParts(conventions)

const PACKAGE_JSON = /^package-json\//

const pick = (isWanted: (rule: string) => boolean): Linter.RulesRecord =>
  Object.fromEntries(Object.entries(rules).filter(([rule]) => isWanted(rule)))

const hooks = reactHooks.configs.flat.recommended

const duplicates = Object.keys(hooks.rules)
  .map((rule) => rule.replace("react-hooks/", "@eslint-react/"))
  .filter((rule) => rule in (react.configs.recommended.rules ?? {}))

const conventionsConfig: Linter.Config[] = [
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  react.configs.recommended,
  hooks,
  { rules: Object.fromEntries(duplicates.map((rule) => [rule, "off"])) },
  prettier,
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { projectService: true },
    },
    name: "kemptlint/conventions",
    plugins: {
      "import-x": importX,
      "jsx-a11y-x": jsxA11y,
      perfectionist,
      promise,
      unicorn,
    },
    rules: pick((rule) => !PACKAGE_JSON.test(rule)),
    settings: {
      "import-x/extensions": EXTENSIONS,
      "import-x/parsers": { "@typescript-eslint/parser": EXTENSIONS },
      "import-x/resolver-next": [resolver],
    },
  },
]

const inCode = (entry: Linter.Config): Linter.Config => ({
  files: CODE,
  ...entry,
})

const config: Linter.Config[] = [
  ...conventionsConfig.map(inCode),
  {
    ...tseslint.configs.disableTypeChecked,
    files: JAVASCRIPT,
  },
  { files: JAVASCRIPT, name: "kemptlint/javascript", rules: javascript },
  {
    files: COMMONJS,
    name: "kemptlint/commonjs",
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  ...overrides,
  {
    files: ["**/package.json"],
    languageOptions: packageJson.configs.recommended.languageOptions,
    name: "kemptlint/package-json",
    plugins: { "package-json": packageJson },
    rules: pick((rule) => PACKAGE_JSON.test(rule)),
  },
]

export default config
