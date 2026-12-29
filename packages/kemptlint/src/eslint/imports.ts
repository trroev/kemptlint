import type { Linter } from "eslint"

import { existsSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

import { CODE } from "./files.ts"

type Nested = Linter.Config | Nested[]

const SORTING = /^perfectionist\/sort-(named-)?imports$/

const NO_REPORTS = {
  reportUnusedDisableDirectives: "off",
  reportUnusedInlineConfigs: "off",
} as const

const flatten = (nested: Nested): Linter.Config[] =>
  Array.isArray(nested) ? nested.flatMap(flatten) : [nested]

const onlySorting = (entry: Linter.Config): Linter.Config => ({
  ...entry,
  ...(entry.linterOptions && {
    linterOptions: { ...entry.linterOptions, ...NO_REPORTS },
  }),
  ...(entry.rules && {
    rules: Object.fromEntries(
      Object.entries(entry.rules).filter(([rule]) => SORTING.test(rule))
    ),
  }),
})

const path = ["js", "mjs", "cjs", "ts", "mts", "cts"]
  .map((extension) => join(process.cwd(), `eslint.config.${extension}`))
  .find((file) => existsSync(file))
if (path === undefined) {
  throw new Error("There is no eslint.config file here to read.")
}
const own: { default: Nested | Promise<Nested> } = await import(
  pathToFileURL(path).href
)

const config: Linter.Config[] = [
  ...flatten(await own.default).map(onlySorting),
  {
    files: CODE,
    languageOptions: {
      parserOptions: { project: false, projectService: false },
    },
    linterOptions: NO_REPORTS,
    name: "kemptlint/only-imports",
  },
]

export default config
