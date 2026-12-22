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

/** The same entry with only the import order left on. */
const onlySorting = (entry: Linter.Config): Linter.Config => ({
  ...entry,
  // A key stays if it was there, because an entry with only `ignores` ignores files everywhere.
  ...(entry.linterOptions && {
    linterOptions: { ...entry.linterOptions, ...NO_REPORTS },
  }),
  ...(entry.rules && {
    rules: Object.fromEntries(
      Object.entries(entry.rules).filter(([rule]) => SORTING.test(rule)),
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

/**
 * The published `kemptlint/eslint/imports`, for `format`. It's the repo's own config,
 * so its ignores, plugins and import groups count, minus everything but import order.
 */
const config: Linter.Config[] = [
  ...flatten(await own.default).map(onlySorting),
  {
    files: CODE,
    // Sorting needs no type information, so files outside a tsconfig work too.
    languageOptions: {
      parserOptions: { project: false, projectService: false },
    },
    linterOptions: NO_REPORTS,
    name: "kemptlint/only-imports",
  },
]

export default config
