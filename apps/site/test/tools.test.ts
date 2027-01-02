import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { appendFile, readFile } from "node:fs/promises"
import { join } from "node:path"
import { test } from "node:test"

import { packageDir, scratchRepo } from "../src/lib/tools.ts"

const cycle = (other: string) => `import "./${other}"\n`

test("a tool that fails or finds nothing gives no output to publish", async () => {
  await using repo = await scratchRepo({
    "src/clean.ts": "export const answer = 42\n",
  })
  await assert.rejects(repo.output("eslint", "src/missing.ts"), {
    message: /^eslint didn't report a problem in src\/missing\.ts:\n/,
  })
  for (const tool of ["biome", "eslint"] as const) {
    await assert.rejects(repo.output(tool, "src/clean.ts"), {
      message: new RegExp(
        `^${tool} didn't report a problem in src/clean\\.ts:\\n`
      ),
    })
  }
})

test("oxlint always reports files in the same order", async () => {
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

const runEslint = async (repo: string, target: string): Promise<string> => {
  const binary = join(await packageDir("kemptlint"), "node_modules/.bin/eslint")
  return new Promise((done) => {
    execFile(
      binary,
      ["--no-color", "--max-warnings=0", target],
      { cwd: repo },
      (_error, stdout, stderr) => done(stdout + stderr)
    )
  })
}

test("ESLint's output is what its command prints for the same file or folder", async () => {
  await using repo = await scratchRepo({
    "src/any.ts":
      "export const parse = (value: any): string => String(value)\nexport var any = 42\n",
    "src/cycle/even.ts": cycle("odd"),
    "src/cycle/odd.ts": cycle("even"),
    "src/cycle-of-one.ts": "export var other = 42\n",
  })
  for (const [target, files] of Object.entries({
    "src/any.ts": ["src/any.ts"],
    "src/cycle": ["src/cycle/even.ts", "src/cycle/odd.ts"],
  })) {
    const { command, text } = await repo.output("eslint", target)
    assert.equal(command, `eslint --max-warnings=0 ${target}`)
    const printed = await runEslint(repo.dir, target)
    assert.equal(text, printed.replaceAll(`${repo.dir}/`, "").trim())
    assert.deepEqual(text.match(/^src\/.+$/gm), files)
  }
})

test("ESLint starts once, however many examples it checks", async () => {
  await using repo = await scratchRepo({
    "src/one.ts": "export var one = 1\n",
    "src/two.ts": "export var two = 2\n",
  })
  await appendFile(
    join(repo.dir, "eslint.config.js"),
    `import { appendFileSync } from "node:fs"\nappendFileSync("starts.log", "started\\n")\n`
  )
  await Promise.all([
    repo.findings("eslint"),
    repo.output("eslint", "src/one.ts"),
    repo.output("eslint", "src/two.ts"),
  ])
  assert.equal(
    await readFile(join(repo.dir, "starts.log"), "utf8"),
    "started\n"
  )
})
