import assert from "node:assert/strict"
import { test } from "node:test"

import { scratchRepo } from "../src/lib/tools.ts"

test("a tool that crashes or finds nothing gives no output to publish", async () => {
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
