import { readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { conventions } from "../src/conventions.ts"
import { coverageTable } from "../src/generate.ts"

const readme = join(import.meta.dirname, "../README.md")

writeFileSync(
  readme,
  readFileSync(readme, "utf8").replace(
    /(<!-- coverage:start -->\n\n)[\s\S]*(<!-- coverage:end -->)/,
    (_, start: string, end: string) =>
      `${start}${coverageTable(conventions)}\n\n${end}`,
  ),
)
