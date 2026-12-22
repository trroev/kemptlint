import type { Files } from "../test-support/repo.ts"

import assert from "node:assert/strict"
import { rmSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"

import { installSpec } from "../src/init/versions.ts"
import { ownPackage } from "../src/own-package.ts"
import {
  Repo as BaseRepo,
  installOnce,
  specsOf,
  version,
} from "../test-support/repo.ts"

const ESLINT = ["--toolchain", "eslint"]
const PEERS = Object.keys(ownPackage.peerDependencies).filter((name) =>
  /eslint|prettier|globals/.test(name),
)
const ALIASES = {
  "@typescript/native": "npm:typescript@^7",
  typescript: "npm:@typescript/typescript6@^6.0.2",
}
const installed = installOnce([
  ...specsOf([...PEERS, "@biomejs/biome"]),
  ...Object.entries(ALIASES).map(([name, spec]) => `${name}@${spec}`),
])

class Repo extends BaseRepo {
  constructor(files: Files = {}, { isInstalled = true } = {}) {
    super(files, { installed, isInstalled, isLinked: true })
  }
}

const DEPS = {
  ...Object.fromEntries(PEERS.map((name) => [name, installSpec(name)])),
  ...ALIASES,
  kemptlint: `^${version}`,
}
const manifest = (more: object = {}) => ({
  name: "app",
  private: true,
  type: "module",
  devDependencies: DEPS,
  ...more,
})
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
const PRETTIER_CONFIG = 'export { default } from "kemptlint/prettier"\n'

describe("init with ESLint + Prettier", { concurrency: 4 }, () => {
  test("without a terminal, TypeScript 7 stays as it is unless --typescript-6 allows the change", async () => {
    const repo = new Repo(
      {
        "package.json": manifest({ devDependencies: { typescript: "^7.1.0" } }),
      },
      { isInstalled: false },
    )
    for (const flags of [[], ["--yes"]]) {
      const { code, output } = await repo.init(...ESLINT, ...flags)
      assert.equal(code, 1)
      assert.match(output, /TypeScript \^7\.1\.0.*needs TypeScript 6/s)
      assert.match(output, /Pass --typescript-6/)
      assert.deepEqual(repo.changed(), [])
    }
  })

  test("the install command gives ESLint a TypeScript it can use", async () => {
    const commandFor = async (typescript?: string) => {
      const repo = new Repo(
        {
          "package.json": manifest({
            devDependencies: typescript ? { typescript } : {},
          }),
          "tsconfig.json": TSCONFIG,
        },
        { isInstalled: false },
      )
      const { code, output } = await repo.init(...ESLINT, "--no-install")
      assert.equal(code, 0, output)
      return output
    }
    const aliases =
      / typescript@npm:@typescript\/typescript6@\^6\.0\.2 @typescript\/native@npm:typescript@\^7\n/
    assert.match(await commandFor(), / typescript@~6\.0\.2\n/)
    assert.match(await commandFor("^7"), aliases)
    assert.match(await commandFor("~6.1.0"), aliases)
    for (const fine of ["^5.9.0", "~6.0.3", ALIASES.typescript]) {
      assert.doesNotMatch(
        await commandFor(fine),
        / typescript@|needs TypeScript/,
      )
    }
    const unknown = await commandFor("catalog:")
    assert.doesNotMatch(unknown, / typescript@/)
    assert.match(unknown, /needs TypeScript 6 at the root.*"catalog:"/)
  })

  test("writes configs that pass their own checks, in ESM and CommonJS repos", async () => {
    for (const [type, extension] of [
      ["module", "js"],
      ["commonjs", "mjs"],
    ]) {
      const repo = new Repo({
        ".gitignore": "node_modules\n/generated\n",
        "generated/bad.ts": "export var a = 1;\n",
        "package.json": manifest({ type, dependencies: { next: "^16" } }),
        "tsconfig.json": TSCONFIG,
      })
      const { code, output } = await repo.init(...ESLINT)
      assert.equal(code, 0, output)
      assert.equal(
        repo.read(`eslint.config.${extension}`),
        `import { includeIgnoreFile } from "eslint/config"
import kemptlint from "kemptlint/eslint"
import next from "kemptlint/eslint/next"

export default [
  includeIgnoreFile(\`\${import.meta.dirname}/.gitignore\`),
  ...kemptlint,
  ...next,
]
`,
      )
      assert.equal(repo.read(`prettier.config.${extension}`), PRETTIER_CONFIG)
      const lint = await repo.run("npm", ["run", "lint"])
      assert.doesNotMatch(lint.output, /eslint\.config|prettier\.config/)
      const format = await repo.run("npm", ["run", "format"])
      assert.equal(format.code, 0, format.output)
      const again = await repo.run("npm", ["run", "lint"])
      assert.equal(again.code, 0, again.output)
    }
  })

  test("without a .gitignore, the config doesn't ask for one", async () => {
    const repo = new Repo({
      "package.json": manifest(),
      "tsconfig.json": TSCONFIG,
    })
    rmSync(join(repo.dir, ".gitignore"))
    const { code, output } = await repo.init(...ESLINT)
    assert.equal(code, 0, output)
    assert.equal(
      repo.read("eslint.config.js"),
      'import kemptlint from "kemptlint/eslint"\n\nexport default [...kemptlint]\n',
    )
    await repo.run("npm", ["run", "format"])
    const lint = await repo.run("npm", ["run", "lint"])
    assert.equal(lint.code, 0, lint.output)
  })

  test("warns about tsconfigs typescript-eslint can't use", async () => {
    const none = new Repo({ "package.json": manifest() })
    assert.match(
      (await none.init(...ESLINT)).output,
      /until a tsconfig\.json includes them/,
    )

    const repo = new Repo({
      "package.json": manifest({ workspaces: ["packages/*"] }),
      "packages/a/package.json": { name: "a" },
      "packages/a/tsconfig.json": {
        compilerOptions: { lib: ["DOM", "ES2026"], target: "es2025" },
      },
      "packages/b/tsconfig.json": { compilerOptions: { lib: ["esnext"] } },
      "tsconfig.json": { compilerOptions: { target: "ES2026" } },
    })
    const { code, output } = await repo.init(...ESLINT)
    assert.equal(code, 0, output)
    assert.match(output, /es2026 in target in tsconfig\.json/)
    assert.match(output, /es2026 in lib in packages\/a\/tsconfig\.json/)
    assert.doesNotMatch(output, /packages\/b|until a tsconfig/)
  })

  test("replaces an older ESLint setup, then switches to Biome and back", async () => {
    const repo = new Repo({
      ".eslintrc.json": {},
      ".prettierrc": "{}\n",
      "package.json": manifest({
        devDependencies: { ...DEPS, "@biomejs/biome": "~2.6.10" },
        scripts: { lint: "eslint .", format: "prettier --write ." },
      }),
      "tsconfig.json": TSCONFIG,
    })
    const refused = await repo.init(...ESLINT, "--yes")
    assert.equal(refused.code, 1)
    assert.deepEqual(repo.changed(), [])

    const { code, output } = await repo.init(...ESLINT, "--replace")
    assert.equal(code, 0, output)
    assert.equal(repo.has(".eslintrc.json"), false)
    assert.equal(repo.has(".prettierrc"), false)
    assert.deepEqual(repo.json("package.json").scripts, SCRIPTS)
    assert.doesNotMatch(output, /No longer needed/)
    // Everything is covered, so the standards have no gap lines.
    assert.doesNotMatch(repo.read("CODING_STANDARDS.md"), /Booleans read/)
    repo.commit()

    const there = await repo.init("--toolchain", "biome", "--replace")
    assert.equal(there.code, 0, there.output)
    assert.equal(repo.has("eslint.config.js"), false)
    assert.equal(repo.has("prettier.config.js"), false)
    assert.match(there.output, /Add to CODING_STANDARDS\.md: Booleans read/)
    assert.match(
      there.output,
      /npm uninstall (?=.*eslint-plugin-unicorn)(?=.*typescript-eslint)(?=.*prettier)/,
    )
    repo.commit()

    const back = await repo.init(...ESLINT, "--replace")
    assert.equal(back.code, 0, back.output)
    assert.equal(repo.has("biome.json"), false)
    assert.deepEqual(repo.json("package.json").scripts, SCRIPTS)
  })

  test("names old plugins kemptlint doesn't use, which can stop ESLint 10 from installing", async () => {
    const old = { "eslint-plugin-react": "^7.37.5" }
    const files = { ".eslintrc.json": {}, "tsconfig.json": TSCONFIG }
    const failing = new Repo(
      {
        ...files,
        ".npmrc": "registry=http://127.0.0.1:9/\nfetch-retries=0\n",
        "package.json": manifest({ devDependencies: old }),
      },
      { isInstalled: false },
    )
    const failed = await failing.init(...ESLINT, "--replace")
    assert.equal(failed.code, 1)
    assert.match(
      failed.output,
      /may not support the new versions.*npm uninstall eslint-plugin-react\n/s,
    )
    assert.deepEqual(failing.changed(), [])

    const repo = new Repo({
      ...files,
      "package.json": manifest({ devDependencies: { ...DEPS, ...old } }),
    })
    const { code, output } = await repo.init(...ESLINT, "--replace")
    assert.equal(code, 0, output)
    assert.match(
      output,
      /No longer needed: npm uninstall eslint-plugin-react\n/,
    )
  })

  test("re-running says nothing is missing, or adds only what is", async () => {
    const repo = new Repo({
      "package.json": manifest(),
      "tsconfig.json": TSCONFIG,
    })
    await repo.init(...ESLINT)
    const own = repo
      .read("eslint.config.js")
      .replace(
        "  ...kemptlint,\n",
        '  ...kemptlint,\n  { rules: { "no-console": "off" } },\n',
      )
    repo.write({ "eslint.config.js": own })
    repo.commit()
    const again = await repo.init(...ESLINT)
    assert.equal(again.code, 0, again.output)
    assert.match(again.output, /nothing is missing/i)
    assert.deepEqual(repo.changed(), [])

    rmSync(join(repo.dir, "prettier.config.js"))
    repo.commit()
    const { code, output } = await repo.init(...ESLINT, "--next")
    assert.equal(code, 0, output)
    assert.equal(repo.read("eslint.config.js"), own)
    assert.equal(repo.read("prettier.config.js"), PRETTIER_CONFIG)
    assert.match(output, /import next from "kemptlint\/eslint\/next"/)
  })
})
