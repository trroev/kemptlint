import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { join } from "node:path"
import { describe, test } from "node:test"

const fixtures = join(import.meta.dirname, "../../fixtures")
/** Type-checks the fixtures in a repo whose only strictness comes from `kemptlint/tsconfig`. */
const typeCheck = (compiler: string): string => {
  const tsc = join(
    import.meta.dirname,
    "../node_modules",
    compiler,
    "lib/tsc.js",
  )
  return spawnSync(
    process.execPath,
    [tsc, "-p", "tsconfig", "--pretty", "false"],
    { cwd: fixtures, encoding: "utf8" },
  ).stdout
}

const VIOLATIONS = {
  strict: "TS2322", // null isn't assignable to string
  "no-unchecked-indexed-access": "TS2322", // string | undefined isn't assignable to string
  "verbatim-module-syntax": "TS1484", // a type imported without `import type`
  "erasable-syntax-only": "TS1294", // an enum
  "no-implicit-override": "TS4114", // a method that overrides without saying so
}

// 5.8 is the oldest version `init` accepts, and the only one here where `strict` is off by default.
for (const compiler of ["typescript-lowest", "typescript"]) {
  describe(`kemptlint/tsconfig with ${compiler}`, () => {
    const output = typeCheck(compiler)
    const errors = [
      ...output.matchAll(/^tsconfig\/([\w-]+)\.ts\(\d+,\d+\): error (TS\d+)/gm),
    ]
    const errorsIn = (file: string) =>
      errors.filter(([, name]) => name === file).map(([, , code]) => code)

    for (const [flag, code] of Object.entries(VIOLATIONS)) {
      test(`${flag} rejects its violation`, () => {
        assert.deepEqual(errorsIn(flag), [code], output)
      })
    }

    test("a clean file passes", () => {
      assert.deepEqual(errorsIn("clean"), [])
      assert.equal(errors.length, Object.keys(VIOLATIONS).length, output)
    })
  })
}
