import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { join } from "node:path"
import { describe, test } from "node:test"

import { installOnce, Repo, root, tarball } from "../test-support/repo.ts"

// These repos install the tools themselves, so this only holds the CLI.
const installed = installOnce([])

const TSCONFIG = {
  compilerOptions: {
    target: "es2024",
    module: "preserve",
    strict: true,
    types: [],
  },
}
const SCRIPTS = {
  format:
    "eslint --fix --config node_modules/kemptlint/dist/eslint/imports.js . && prettier --write .",
  lint: "eslint --max-warnings=0 . && prettier --check .",
}

describe("init with ESLint + Prettier, installing", { concurrency: 4 }, () => {
  for (const manager of ["npm", "pnpm"]) {
    for (const major of [7, 6]) {
      test(`sets up an empty repo with ${manager} and TypeScript ${major}, installing the tools`, async () => {
        const repo = new Repo(
          { "tsconfig.json": TSCONFIG },
          { installed, isInstalled: false },
        )
        execFileSync(
          manager,
          [
            manager === "npm" ? "install" : "add",
            "-D",
            join(root, tarball),
            `typescript@^${major}`,
          ],
          { cwd: repo.dir, stdio: "ignore" },
        )
        const { code, output } = await repo.init(
          "--toolchain",
          "eslint",
          ...(major === 7 ? ["--typescript-6"] : []),
        )
        assert.equal(code, 0, output)
        const { devDependencies, scripts } = repo.json("package.json")
        assert.match(devDependencies.eslint, /^\^10\.\d+\.\d+$/)
        assert.match(devDependencies["typescript-eslint"], /^\^8\.\d+\.\d+$/)
        assert.equal("@next/eslint-plugin-next" in devDependencies, false)
        assert.equal("@typescript/native" in devDependencies, major === 7)
        assert.deepEqual(
          { format: scripts.format, lint: scripts.lint },
          SCRIPTS,
        )
        // The repo's own type check stays on its version.
        const tsc = await repo.run(join(repo.dir, "node_modules/.bin/tsc"), [
          "-v",
        ])
        assert.match(tsc.output, new RegExp(`^Version ${major}\\.`))

        const formatted = await repo.run(manager, ["run", "format"])
        assert.equal(formatted.code, 0, formatted.output)
        const clean = await repo.run(manager, ["run", "lint"])
        assert.equal(clean.code, 0, clean.output)

        // An unused disable comment is only a warning, and must still fail.
        repo.write({
          "bad.ts":
            "// eslint-disable-next-line no-var\nexport const answer = 42\n",
        })
        const warned = await repo.run(manager, ["run", "lint"])
        assert.notEqual(warned.code, 0)
        assert.match(warned.output, /Unused eslint-disable directive/)

        // Only type information shows this one.
        repo.write({
          "bad.ts":
            "const save = async (): Promise<void> => {\n  await Promise.resolve()\n}\n\nexport const submit = (): void => {\n  save()\n}\n",
        })
        const typed = await repo.run(manager, ["run", "lint"])
        assert.notEqual(typed.code, 0)
        assert.match(typed.output, /no-floating-promises/)

        repo.write({
          "bad.ts":
            "import { b, a } from './values';\nimport type { C } from './types';\n\nexport const used = [a, b];\nexport type D = C;\n",
          "types.ts": "export type C = string\n",
          "values.ts": "export const a = 1\nexport const b = 2\n",
        })
        const unformatted = await repo.run(manager, ["run", "lint"])
        assert.notEqual(unformatted.code, 0)
        const fixed = await repo.run(manager, ["run", "format"])
        assert.equal(fixed.code, 0, fixed.output)
        assert.equal(
          repo.read("bad.ts"),
          'import type { C } from "./types"\n\nimport { a, b } from "./values"\n\nexport const used = [a, b]\nexport type D = C\n',
        )
        const passing = await repo.run(manager, ["run", "lint"])
        assert.equal(passing.code, 0, passing.output)
      })
    }
  }
})
