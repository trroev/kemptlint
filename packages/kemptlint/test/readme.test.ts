import type { RuleList } from "../src/shape.ts"

import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"

import { conventions } from "../src/conventions.ts"
import { coverageTable } from "../src/generate.ts"
import { TOOLCHAINS } from "../src/shape.ts"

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

const GAPS: Record<(typeof TOOLCHAINS)[number], string[]> = {
  biome: ["return-types", "boolean-names"],
  eslint: [],
  oxlint: [
    "no-enum",
    "generic-names",
    "boolean-names",
    "no-evolving-types",
    "no-undeclared-dependencies",
    "no-duplicate-dependencies",
    "no-leaked-render",
    "no-leaked-dollar",
    "no-async-client-components",
  ],
}

for (const toolchain of TOOLCHAINS) {
  test(`every ${toolchain} gap has a gap line, under a heading the standards template has`, () => {
    const template = read("CODING_STANDARDS.md")
    const gaps = Object.entries(conventions as RuleList).flatMap(
      ([id, { [toolchain]: entry }]) =>
        "gap" in entry ? [{ id, ...entry.line }] : [],
    )
    assert.deepEqual(
      gaps.map(({ id }) => id),
      GAPS[toolchain],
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
}
