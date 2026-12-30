import assert from "node:assert/strict"
import { test } from "node:test"

import { scratchRepo } from "../src/lib/tools.ts"

test("a tool that fails or finds nothing gives no output to publish", async () => {
  await using repo = await scratchRepo({
    "src/clean.ts": "export const answer = 42\n",
  })
  await assert.rejects(repo.output("eslint", "src/missing.ts"), {
    message: /^eslint didn't report a problem in src\/missing\.ts:\n/,
  })
  await assert.rejects(repo.output("biome", "src/clean.ts"), {
    message: /^biome didn't report a problem in src\/clean\.ts:\n/,
  })
})

test("oxlint always reports files in the same order", async () => {
  const cycle = (other: string) => `import "./${other}"\n`
  await using repo = await scratchRepo({
    "src/cycle/even.ts": cycle("odd"),
    "src/cycle/odd.ts": cycle("even"),
  })
  const runs = 10
  for (let run = 1; run < runs; run += 1) {
    await repo.output("oxlint", "src/cycle")
  }
  const { command, text } = await repo.output("oxlint", "src/cycle")
  assert.equal(command, "oxlint --deny-warnings src/cycle")
  const reported = [...text.matchAll(/\[src\/cycle\/(\w+)\.ts:/g)]
  assert.deepEqual(
    reported.map(([, name]) => name),
    Array.from({ length: runs }, () => ["even", "odd"]).flat()
  )
})
