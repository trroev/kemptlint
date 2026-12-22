import type { RuleList } from "../src/shape.ts"

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { conventions } from "../src/conventions.ts"
import { coverageTable } from "../src/generate.ts"

const read = (file: string) =>
  readFileSync(join(import.meta.dirname, "..", file), "utf8")

/** Biome pads the README's table columns, so padding doesn't count. */
const unpadded = (table = "") =>
  table.replace(/ +\|/g, " |").replace(/-{3,}/g, "---")

test("the README's coverage table is up to date", () => {
  const [, table] =
    /<!-- coverage:start -->\n\n([\s\S]*?)\n\n<!-- coverage:end -->/.exec(
      read("README.md"),
    ) ?? []
  assert.equal(
    unpadded(table),
    coverageTable(conventions),
    "run `pnpm --filter kemptlint coverage`",
  )
})

test("every gap has a gap line, under a heading the standards template has", () => {
  const template = read("CODING_STANDARDS.md")
  const gaps = Object.entries(conventions as RuleList).flatMap(
    ([id, { biome }]) => ("gap" in biome ? [{ id, ...biome.line }] : []),
  )
  assert.deepEqual(
    gaps.map(({ id }) => id),
    ["return-types", "boolean-names"],
  )
  for (const { id, section, text } of gaps) {
    assert.ok(text.trim(), id)
    assert.ok(
      template.includes(`\n## ${section}\n`),
      `${id}: no "${section}" heading`,
    )
    assert.ok(
      !template.includes(text),
      `${id}: the template already has its gap line`,
    )
  }
})
