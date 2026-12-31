import type { Files } from "../test-support/repo.ts"

import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { rmSync, symlinkSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"

import {
  Repo as BaseRepo,
  installOnce,
  root,
  specsOf,
  tarball,
  version,
} from "../test-support/repo.ts"

const installed = installOnce(
  specsOf(["@biomejs/biome", "oxlint", "oxlint-tsgolint", "oxfmt"])
)
const DEPS = { "@biomejs/biome": "~2.6.10", kemptlint: `^${version}` }

class Repo extends BaseRepo {
  constructor(files: Files = {}, { isInstalled = true } = {}) {
    super(files, { installed, isInstalled })
  }
}

const BIOME = ["--toolchain", "biome"]
const manifest = (more: object = {}) => ({
  name: "app",
  private: true,
  type: "module",
  devDependencies: DEPS,
  ...more,
})
const kemptBiome = { extends: ["kemptlint/biome"] }
const SCRIPTS = {
  lint: "biome check --error-on-warnings",
  format: "biome check --write --linter-enabled=false",
}

describe("init", { concurrency: 4 }, () => {
  test("the tarball holds only what a repo needs", () => {
    const files = execFileSync("tar", ["-tzf", join(root, tarball)], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")
    const outside = files
      .map((f) => f.replace("package/", ""))
      .filter((f) => !/^dist\/[\w/-]+\.(js|json|d\.ts)$/.test(f))
    assert.deepEqual(outside.sort(), [
      "CODING_STANDARDS.md",
      "LICENSE",
      "README.md",
      "dist/array-syntax.grit",
      "dist/no-react-fc.grit",
      "package.json",
      "tsconfig.strict.json",
    ])
  })

  for (const [manager, lockfile] of [
    ["npm", "package-lock.json"],
    ["pnpm", "pnpm-lock.yaml"],
  ] as const) {
    test(`sets up an empty repo with ${manager}, installing Biome`, async () => {
      const repo = new Repo({}, { isInstalled: false })
      execFileSync(
        manager,
        manager === "npm"
          ? ["install", "-D", join(root, tarball)]
          : ["add", "-D", join(root, tarball)],
        {
          cwd: repo.dir,
          stdio: "ignore",
        }
      )
      assert.ok(repo.has(lockfile))

      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      assert.match(
        repo.json("package.json").devDependencies["@biomejs/biome"],
        /^~2\.6\.\d+$/
      )
      const { format, lint } = repo.json("package.json").scripts
      assert.deepEqual({ format, lint }, SCRIPTS)
      assert.deepEqual(repo.json("biome.json").extends, ["kemptlint/biome"])

      await repo.run(manager, ["run", "format"])
      const clean = await repo.run(manager, ["run", "lint"])
      assert.equal(clean.code, 0, clean.output)

      repo.write({
        "bad.ts":
          'import { join } from "node:path"\n\nexport const answer = 42\n',
      })
      const warned = await repo.run(manager, ["run", "lint"])
      assert.notEqual(warned.code, 0)
      assert.match(warned.output, /noUnusedImports/)

      repo.write({
        "bad.ts":
          "import { join, basename } from 'node:path';\n\nexport const used = [join, basename, <any>1];\n",
      })
      const formatted = await repo.run(manager, ["run", "format"])
      assert.equal(formatted.code, 0, formatted.output)
      assert.equal(
        repo.read("bad.ts"),
        'import { basename, join } from "node:path"\n\nexport const used = [join, basename, <any>1]\n'
      )
    })
  }

  test("creates a package.json when there is none", async () => {
    const repo = new Repo({}, { isInstalled: false })
    const { code, output } = await repo.init(...BIOME, "--no-install")
    assert.equal(code, 0, output)
    assert.deepEqual(repo.json("package.json"), {
      private: true,
      scripts: SCRIPTS,
    })
    assert.ok(
      output.includes(
        `npm install --save-dev kemptlint@^${version} @biomejs/biome@~2.6.10`
      ),
      output
    )
    assert.deepEqual(repo.changed(), [
      "CODING_STANDARDS.md",
      "biome.json",
      "package.json",
    ])
  })

  test("a failed install leaves configs and scripts alone", async () => {
    const repo = new Repo(
      {
        "package.json": manifest({ devDependencies: {} }),
        ".npmrc": "registry=http://127.0.0.1:9/\nfetch-retries=0\n",
        ".prettierrc": "{}\n",
      },
      { isInstalled: false }
    )
    const { code, output } = await repo.init(...BIOME, "--replace")
    assert.equal(code, 1)
    assert.match(output, /install failed/i)
    assert.deepEqual(repo.changed(), [])
  })

  test("copies the standards with a gap line per gap, and never overwrites them", async () => {
    const repo = new Repo({ "package.json": manifest() })
    await repo.init(...BIOME)
    const standards = repo.read("CODING_STANDARDS.md")
    assert.match(
      standards,
      /## TypeScript\n[^#]*- Declare return types on exported functions, components excepted\.\n/
    )
    assert.match(
      standards,
      /## Naming and modules\n[^#]*- Booleans read as questions \(`isOpen`, `hasError`\)\.\n/
    )

    const own = new Repo({
      "package.json": manifest(),
      "CODING_STANDARDS.md": "# Ours\n",
    })
    const { output } = await own.init(...BIOME)
    assert.equal(own.read("CODING_STANDARDS.md"), "# Ours\n")
    assert.match(output, /Declare return types on exported functions/)

    const none = new Repo({ "package.json": manifest() })
    await none.init(...BIOME, "--no-standards")
    assert.equal(none.has("CODING_STANDARDS.md"), false)
  })

  test("Next exemptions follow the next dependency, in any workspace package, unless told otherwise", async () => {
    const files = {
      "package.json": manifest({ workspaces: ["apps/*"] }),
      "apps/web/package.json": {
        name: "web",
        dependencies: { next: "^16.0.0" },
      },
    }
    const detected = new Repo(files)
    await detected.init(...BIOME)
    assert.deepEqual(detected.json("biome.json").extends, [
      "kemptlint/biome",
      "kemptlint/biome/next",
    ])

    const refused = new Repo(files)
    await refused.init(...BIOME, "--no-next")
    assert.deepEqual(refused.json("biome.json").extends, ["kemptlint/biome"])

    const asked = new Repo({ "package.json": manifest() })
    await asked.init(...BIOME, "--next")
    assert.deepEqual(asked.json("biome.json").extends, [
      "kemptlint/biome",
      "kemptlint/biome/next",
    ])
  })

  describe("the Turborepo and Playwright rules", () => {
    const domainsFor = async (files: Files) => {
      const repo = new Repo(files)
      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      return { domains: repo.json("biome.json").linter?.domains, output, repo }
    }

    test("are turned on in biome.json, whichever workspace package lists them", async () => {
      const { domains, output, repo } = await domainsFor({
        "package.json": manifest({
          devDependencies: { ...DEPS, turbo: "^2.0.0" },
        }),
        "pnpm-workspace.yaml": "packages:\n  - packages/*\n",
        "packages/e2e/package.json": {
          name: "e2e",
          devDependencies: { "@playwright/test": "catalog:" },
        },
      })
      assert.deepEqual(domains, {
        playwright: "recommended",
        turborepo: "recommended",
      })
      assert.match(output, /playwright, turborepo/)

      const written = repo.read("biome.json")
      await repo.run("npm", ["run", "format"])
      assert.equal(repo.read("biome.json"), written)
      const lint = await repo.run("npm", ["run", "lint"])
      assert.equal(lint.code, 0, lint.output)
    })

    test("are turned on whatever the version", async () => {
      for (const spec of ["^2.0.0", "*", "", "latest", "catalog:"]) {
        const { domains } = await domainsFor({
          "package.json": manifest({
            devDependencies: { ...DEPS, turbo: spec },
          }),
        })
        assert.deepEqual(domains, { turborepo: "recommended" }, `"${spec}"`)
      }
    })

    test("are left out when no package lists the library", async () => {
      const { domains } = await domainsFor({ "package.json": manifest() })
      assert.equal(domains, undefined)
    })
  })

  test("rules for libraries that report nothing on their own are never turned on", async () => {
    const repo = new Repo({
      "package.json": manifest({
        dependencies: {
          "@tanstack/react-query": "catalog:",
          "drizzle-orm": "catalog:",
        },
        devDependencies: { ...DEPS, tailwindcss: "^4.0.0" },
      }),
    })
    const { code, output } = await repo.init(...BIOME)
    assert.equal(code, 0, output)
    assert.equal(repo.json("biome.json").linter, undefined)
  })

  describe("without a terminal", () => {
    test("a missing --toolchain is an error that writes nothing", async () => {
      const repo = new Repo({ "package.json": manifest() })
      const { code, output } = await repo.init("--yes")
      assert.equal(code, 1)
      assert.match(output, /--toolchain/)
      assert.deepEqual(repo.changed(), [])
    })

    test("a toolchain that isn't built is an error", async () => {
      const repo = new Repo({ "package.json": manifest() })
      const { code, output } = await repo.init("--toolchain", "prettier")
      assert.equal(code, 1)
      assert.match(output, /prettier.*biome, oxlint/s)
      assert.deepEqual(repo.changed(), [])
    })
  })

  test("Node below 22.18 is refused before anything is written", async () => {
    const repo = new Repo({ "package.json": manifest() })
    const old =
      'data:text/javascript,Object.defineProperty(process.versions,"node",{value:"22.17.1"})'
    const cli = join(installed, "node_modules/kemptlint/dist/cli.js")
    const { code, output } = await repo.run(process.execPath, [
      "--import",
      old,
      cli,
      "init",
      ...BIOME,
    ])
    assert.equal(code, 1)
    assert.match(output, /22\.18/)
    assert.deepEqual(repo.changed(), [])
  })

  test("inside a workspace package it stops and names the root", async () => {
    const repo = new Repo({
      "package.json": manifest(),
      "pnpm-workspace.yaml": "packages:\n  # apps\n  - 'apps/*'\n",
      "apps/web/package.json": { name: "web" },
    })
    const cli = join(installed, "node_modules/kemptlint/dist/cli.js")
    const { code, output } = await repo.run(
      process.execPath,
      [cli, "init", ...BIOME],
      join(repo.dir, "apps/web")
    )
    assert.equal(code, 1)
    assert.match(output, /root/)
    assert.deepEqual(repo.changed(), [])
  })

  describe("pnpm-workspace.yaml", () => {
    const initWith = async (yaml: string) => {
      const repo = new Repo(
        {
          "package.json": manifest(),
          "pnpm-workspace.yaml": yaml,
          "packages/e2e #1/package.json": {
            name: "e2e",
            devDependencies: { "@playwright/test": "catalog:" },
          },
        },
        { isInstalled: false }
      )
      return { repo, ...(await repo.init(...BIOME, "--no-install")) }
    }

    for (const [form, yaml] of Object.entries({
      "a block list": "packages:\n  - packages/*\n",
      "an inline list": "packages: [apps/*, packages/*]\n",
      "an inline list over several lines":
        "packages: [\n    apps/*, # one, two\n    packages/*\n  ]\n",
      "single quotes": "packages:\n  - 'packages/*'\n",
      "double quotes": 'packages:\n  - "packages/*"\n',
      comments: "# a\npackages: # b\n  # c\n\n  - packages/* # d\n",
      "a # inside quotes": "packages:\n  - 'packages/e2e #1'\n",
      "a # inside quotes, inline": "packages: ['packages/e2e #1']\n",
      "an anchor on the list": "packages: &all\n  - packages/*\n",
      "an anchor on a pattern": "packages:\n  - &all packages/*\n",
      "an alias": "all: &all\n  - packages/*\npackages: *all\n",
      "a merge key": "all: &all\n  packages:\n    - packages/*\n<<: *all\n",
      "a quoted key": '"packages":\n  - packages/*\n',
      "an alias used 100 times": `packages:\n  - packages/*\nall:\n  - &all 1.0.0\n${"  - *all\n".repeat(100)}`,
    })) {
      test(`finds the packages with ${form}`, async () => {
        const { code, output, repo } = await initWith(yaml)
        assert.equal(code, 0, output)
        assert.deepEqual(repo.json("biome.json").linter?.domains, {
          playwright: "recommended",
        })
      })
    }

    for (const [form, yaml] of Object.entries({
      "an excluded package":
        "packages:\n  - packages/*\n  - '!packages/e2e*'\n",
      "no list of packages": "catalog:\n  react: ^19.0.0\n",
      "an empty list": "packages:\n",
      "nothing in it": "",
      "only a comment": "# packages\n",
    })) {
      test(`leaves packages out with ${form}`, async () => {
        const { code, output, repo } = await initWith(yaml)
        assert.equal(code, 0, output)
        assert.equal(repo.json("biome.json").linter?.domains, undefined)
      })
    }

    for (const [form, yaml, reason] of [
      ["broken YAML", "packages: [packages/*\n", /line 2/],
      ["an unquoted !", "packages:\n  - !packages/e2e\n", /!packages\/e2e/],
      ["an alias to nothing", "packages: *all\n", /all/],
      ["no packages key", "- packages/*\n", /settings/],
      ["no space after the key", "packages:packages/*\n", /settings/],
      ["a pattern that isn't in a list", "packages: packages/*\n", /list/],
      ["a pattern that isn't text", "packages:\n  - 1\n", /list/],
      ["an empty pattern", "packages:\n  -\n", /list/],
      ["an empty pattern in quotes", "packages:\n  - ''\n", /list/],
    ] as const) {
      test(`stops before writing anything with ${form}`, async () => {
        const { code, output, repo } = await initWith(yaml)
        assert.equal(code, 1)
        assert.match(output, /pnpm-workspace\.yaml/)
        assert.match(output, reason)
        assert.doesNotMatch(output, /^\s+at /m)
        assert.deepEqual(repo.changed(), [])
      })
    }
  })

  describe("package.json", () => {
    const BYTE_ORDER_MARK = "\uFEFF"
    const initWith = async (files: Files, ...flags: string[]) => {
      const repo = new Repo(
        {
          "package.json": manifest({ workspaces: ["packages/*"] }),
          "packages/e2e/package.json": { name: "e2e" },
          ...files,
        },
        { isInstalled: false }
      )
      return { repo, ...(await repo.init(...BIOME, "--no-install", ...flags)) }
    }

    for (const [place, path, named] of [
      ["the root", "package.json", /repo-\d+\/package\.json: /],
      [
        "a workspace package",
        "packages/e2e/package.json",
        /repo-\d+\/packages\/e2e\/package\.json: /,
      ],
    ] as const) {
      for (const [form, text, reason] of [
        ["a trailing comma", '{ "name": "e2e", }\n', /JSON at position/],
        ["nothing in it", "", /end of JSON/],
        ["a list", "[]\n", /must be a JSON object/],
        ["null", "null\n", /must be a JSON object/],
        ["a string", '"x"\n', /must be a JSON object/],
      ] as const) {
        test(`stops before writing anything with ${form} in ${place}`, async () => {
          const { code, output, repo } = await initWith({ [path]: text })
          assert.equal(code, 1)
          assert.match(output, named)
          assert.match(output, reason)
          assert.doesNotMatch(output, /^\s+at /m)
          assert.deepEqual(repo.changed(), [])
        })
      }
    }

    const invalidScripts = [null, [], "x", { lint: 1 }, { build: false }]
    for (const [path, field, values] of [
      ["package.json", "workspaces", [null, [1], "packages/*"]],
      ["package.json", "workspaces.packages", [null, [1], "packages/*"]],
      ["package.json", "packageManager", [null, 1]],
      ["package.json", "scripts", invalidScripts],
      ["packages/e2e/package.json", "scripts", invalidScripts],
    ] as const) {
      for (const value of values) {
        test(`stops before writing anything with ${field}: ${JSON.stringify(value)} in ${path}`, async () => {
          const invalid =
            field === "workspaces.packages"
              ? { workspaces: { packages: value } }
              : { [field]: value }
          const { code, output, repo } = await initWith(
            { [path]: invalid },
            "--yes"
          )
          assert.equal(code, 1, output)
          assert.ok(output.includes(join(repo.dir, path)), output)
          assert.ok(output.includes(field), output)
          assert.doesNotMatch(output, /^\s+at /m)
          assert.equal(
            repo.git("status", "--porcelain", "-uall", "--ignored"),
            ""
          )
        })
      }
    }

    for (const workspaces of [["packages/*"], { packages: ["packages/*"] }]) {
      test(`finds packages with ${JSON.stringify(workspaces)} and null dependencies`, async () => {
        const app = manifest({
          workspaces,
          dependencies: null,
          devDependencies: null,
        })
        const { code, output, repo } = await initWith(
          {
            "package.json": app,
            "packages/e2e/package.json": {
              devDependencies: { turbo: "catalog:" },
            },
          },
          "--yes"
        )
        assert.equal(code, 0, output)
        assert.deepEqual(repo.json("biome.json").linter?.domains, {
          turborepo: "recommended",
        })
        assert.deepEqual(repo.json("package.json"), {
          ...app,
          scripts: SCRIPTS,
        })
      })
    }

    test("is read with a byte order mark in the root, which stays when it's edited", async () => {
      const { code, output, repo } = await initWith({
        "package.json": `${BYTE_ORDER_MARK}${JSON.stringify(manifest())}\n`,
      })
      assert.equal(code, 0, output)
      const [mark, ...rest] = repo.read("package.json")
      assert.equal(mark, BYTE_ORDER_MARK)
      assert.deepEqual(
        JSON.parse(rest.join("")),
        manifest({ scripts: SCRIPTS })
      )
    })

    test("is read with a byte order mark in a workspace package", async () => {
      const e2e = { devDependencies: { "@playwright/test": "^1.50.0" } }
      const { code, output, repo } = await initWith({
        "packages/e2e/package.json": `${BYTE_ORDER_MARK}${JSON.stringify(e2e)}\n`,
      })
      assert.equal(code, 0, output)
      assert.deepEqual(repo.json("biome.json").linter?.domains, {
        playwright: "recommended",
      })
    })
  })

  describe("replacing an existing setup", () => {
    const existing = {
      "package.json": manifest({
        scripts: {
          lint: "eslint .",
          format: "turbo run format",
          "lint:fix": "eslint . --fix",
        },
        prettier: { semi: true },
        devDependencies: { ...DEPS, eslint: "^9.0.0", prettier: "^3.0.0" },
      }),
      "eslint.config.js": "export default []\n",
      "pnpm-workspace.yaml": "packages:\n  - packages/*\n",
      "packages/a/package.json": { name: "a", scripts: { lint: "eslint src" } },
      "packages/a/.eslintrc.json": {},
      "pnpm-lock.yaml": "lockfileVersion: '9.0'\n",
    }

    test("--yes alone isn't enough", async () => {
      const repo = new Repo(existing)
      const { code, output } = await repo.init(...BIOME, "--yes")
      assert.equal(code, 1)
      assert.match(output, /--replace/)
      assert.match(output, /packages\/a\/\.eslintrc\.json/)
      assert.deepEqual(repo.changed(), [])
    })

    test("--replace deletes every old config, nested ones too, and reports the rest", async () => {
      const repo = new Repo(existing)
      const { code, output } = await repo.init(...BIOME, "--replace")
      assert.equal(code, 0, output)
      assert.equal(repo.has("eslint.config.js"), false)
      assert.equal(repo.has("packages/a/.eslintrc.json"), false)

      const { prettier, scripts } = repo.json("package.json")
      assert.equal(prettier, undefined)
      assert.deepEqual(scripts, {
        lint: SCRIPTS.lint,
        format: "turbo run format",
        "lint:fix": "eslint . --fix",
      })
      assert.match(output, /eslint \..*biome check --error-on-warnings/)
      assert.match(output, /biome check --write --linter-enabled=false/)
      assert.match(output, /lint:fix/)
      assert.match(output, /packages\/a\/package\.json.*eslint src/)
      assert.match(output, /pnpm remove -w eslint prettier/)
      assert.equal(
        repo.json("packages/a/package.json").scripts.lint,
        "eslint src"
      )
    })

    test("a script that also runs something else is kept", async () => {
      const repo = new Repo({
        "package.json": manifest({ scripts: { lint: "eslint . && tsc" } }),
        ".eslintrc.json": {},
      })
      const { output } = await repo.init(...BIOME, "--replace")
      assert.equal(repo.json("package.json").scripts.lint, "eslint . && tsc")
      assert.match(output, /biome check --error-on-warnings/)
    })

    test("a Biome config that doesn't use kemptlint is replaced", async () => {
      const repo = new Repo({
        "package.json": manifest(),
        "biome.jsonc": '{ "extends": ["ultracite/biome/core"] }\n',
      })
      const { code, output } = await repo.init(...BIOME, "--replace")
      assert.equal(code, 0, output)
      assert.equal(repo.has("biome.jsonc"), false)
      assert.deepEqual(repo.json("biome.json").extends, ["kemptlint/biome"])
    })

    test("refuses when git couldn't restore a file", async () => {
      const modified = new Repo(existing)
      modified.write({ "eslint.config.js": "export default [{}]\n" })
      const untracked = new Repo({ "package.json": manifest() })
      untracked.write({ ".prettierrc": "{}\n" })
      const ignored = new Repo({
        "package.json": manifest(),
        ".gitignore": "node_modules\n.prettierrc\n",
      })
      ignored.write({ ".prettierrc": "{}\n" })
      const linked = new Repo({
        "package.json": manifest(),
        "shared/prettierrc": "{}\n",
      })
      symlinkSync("shared/prettierrc", join(linked.dir, ".prettierrc"))

      for (const [repo, file] of [
        [modified, "eslint.config.js"],
        [untracked, ".prettierrc"],
        [ignored, ".prettierrc"],
        [linked, ".prettierrc"],
      ] as const) {
        const before = repo.changed()
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 1, output)
        assert.ok(output.includes(file), output)
        assert.deepEqual(repo.changed(), before)
        assert.ok(repo.has(file))
      }
    })

    describe("with an uncommitted package.json", () => {
      const config = { "eslint.config.js": "export default []\n" }
      const old = { format: "eslint . --fix", lint: "eslint ." }
      const committed = manifest({ scripts: old })

      for (const [form, files, scripts] of [
        [
          "a changed lint script",
          { "package.json": committed },
          { ...old, lint: "eslint . --max-warnings=3" },
        ],
        [
          "a changed format script",
          { "package.json": committed },
          { ...old, format: "eslint . --fix --quiet" },
        ],
        [
          "a new lint script",
          { "package.json": manifest() },
          { lint: "eslint ." },
        ],
        ["scripts in an untracked file", {}, { lint: "eslint ." }],
      ] as const) {
        test(`refuses to replace ${form}`, async () => {
          const repo = new Repo({ ...config, ...files })
          repo.write({ "package.json": manifest({ scripts }) })
          const before = repo.changed()
          const { code, output } = await repo.init(...BIOME, "--replace")
          assert.equal(code, 1, output)
          assert.match(output, /^ {2}package\.json$/m)
          assert.deepEqual(repo.changed(), before)
          assert.deepEqual(repo.json("package.json").scripts, scripts)
        })
      }

      test("replaces committed scripts when the change is elsewhere", async () => {
        const repo = new Repo({ ...config, "package.json": committed })
        repo.write({ "package.json": { ...committed, description: "new" } })
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 0, output)
        const { description, scripts } = repo.json("package.json")
        assert.equal(description, "new")
        assert.deepEqual(scripts, SCRIPTS)
      })

      test("refuses to replace a script that's staged but not committed", async () => {
        const repo = new Repo({ ...config, "package.json": committed })
        const scripts = { ...old, lint: "eslint . --max-warnings=3" }
        repo.write({ "package.json": manifest({ scripts }) })
        repo.git("add", "package.json")
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 1, output)
        assert.deepEqual(repo.json("package.json").scripts, scripts)
      })

      test("refuses without --replace too, before it asks", async () => {
        const repo = new Repo({ ...config, "package.json": committed })
        const scripts = { ...old, lint: "eslint . --max-warnings=3" }
        repo.write({ "package.json": manifest({ scripts }) })
        const { code, output } = await repo.init(...BIOME, "--yes")
        assert.equal(code, 1, output)
        assert.match(output, /^ {2}package\.json$/m)
        assert.deepEqual(repo.json("package.json").scripts, scripts)
      })

      test("adds a script whose removal isn't committed", async () => {
        const repo = new Repo({ ...config, "package.json": committed })
        repo.write({ "package.json": manifest() })
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 0, output)
        assert.deepEqual(repo.json("package.json").scripts, SCRIPTS)
      })

      test("checks the file that a symlinked package.json points to", async () => {
        const repo = new Repo({ ...config, "shared/package.json": committed })
        symlinkSync("shared/package.json", join(repo.dir, "package.json"))
        repo.commit()
        const scripts = { ...old, lint: "eslint . --max-warnings=3" }
        repo.write({ "shared/package.json": manifest({ scripts }) })
        const refused = await repo.init(...BIOME, "--replace")
        assert.equal(refused.code, 1, refused.output)
        assert.deepEqual(repo.json("shared/package.json").scripts, scripts)

        repo.commit()
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 0, output)
        assert.deepEqual(repo.json("shared/package.json").scripts, SCRIPTS)
      })

      for (const [form, link, target, files] of [
        ["the root", "package.json", "shared/package.json", {}],
        [
          "a workspace package",
          "packages/a/package.json",
          "../../shared/package.json",
          {
            "package.json": manifest({ workspaces: ["packages/*"] }),
            "packages/a/index.js": "",
          },
        ],
      ] as const) {
        test(`refuses to remove a key through a symlink at ${form}`, async () => {
          const shared = { name: "a", prettier: {} }
          const repo = new Repo({ ...files, "shared/package.json": shared })
          symlinkSync(target, join(repo.dir, link))
          repo.commit()
          const edited = { ...shared, prettier: { semi: false } }
          repo.write({ "shared/package.json": edited })
          const before = repo.changed()
          const refused = await repo.init(...BIOME, "--replace", "--no-install")
          assert.equal(refused.code, 1, refused.output)
          assert.ok(refused.output.includes(`\n  ${link}\n`), refused.output)
          assert.deepEqual(repo.changed(), before)
          assert.deepEqual(repo.json("shared/package.json"), edited)

          repo.commit()
          const { code, output } = await repo.init(
            ...BIOME,
            "--replace",
            "--no-install"
          )
          assert.equal(code, 0, output)
          assert.equal(repo.json("shared/package.json").prettier, undefined)
        })
      }

      test("adds scripts where there were none", async () => {
        const repo = new Repo(config)
        repo.write({ "package.json": manifest() })
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 0, output)
        assert.deepEqual(repo.json("package.json").scripts, SCRIPTS)
      })
    })
  })

  describe("re-running", () => {
    test("says so when nothing is missing", async () => {
      const repo = new Repo({
        "package.json": manifest(),
        "tsconfig.json": { compilerOptions: { module: "esnext" } },
      })
      await repo.init(...BIOME)
      repo.commit()
      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      assert.match(output, /nothing is missing/i)
      assert.deepEqual(repo.changed(), [])
    })

    test("adds what's missing and leaves the config and its overrides alone", async () => {
      const config = {
        ...kemptBiome,
        linter: { rules: { style: { noEnum: "off" } } },
      }
      const nested = { root: false, extends: ["//"] }
      const repo = new Repo({
        "package.json": manifest({ scripts: { lint: "biome check src" } }),
        "biome.json": config,
        "packages/a/biome.json": nested,
      })
      const { code, output } = await repo.init(...BIOME, "--next")
      assert.equal(code, 0, output)
      assert.deepEqual(repo.json("biome.json"), config)
      assert.deepEqual(repo.json("packages/a/biome.json"), nested)
      assert.deepEqual(repo.json("package.json").scripts, {
        lint: "biome check src",
        format: SCRIPTS.format,
      })
      assert.ok(repo.has("CODING_STANDARDS.md"))
      assert.match(output, /"kemptlint\/biome\/next"/)
    })

    test("prints a missing library domain, but not one the repo has set", async () => {
      const config = {
        ...kemptBiome,
        linter: { domains: { turborepo: "none" } },
      }
      const repo = new Repo({
        "package.json": manifest({
          devDependencies: {
            ...DEPS,
            "@playwright/test": "^1.50.0",
            "drizzle-orm": "catalog:",
            turbo: "^2.0.0",
          },
        }),
        "biome.json": config,
      })
      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      assert.deepEqual(repo.json("biome.json"), config)
      assert.match(output, /"playwright": "recommended"/)
      assert.doesNotMatch(output, /turborepo|drizzle/)
    })
  })

  describe("oxlint + oxfmt", () => {
    const OX = ["--toolchain", "oxlint"]
    const OX_DEPS = {
      kemptlint: `^${version}`,
      oxfmt: "~0.85.0",
      oxlint: "~1.100.0",
      "oxlint-tsgolint": "~7.1.2000",
    }
    const OX_SCRIPTS = {
      format: "oxfmt",
      lint: "oxlint --deny-warnings && oxfmt --check",
    }
    const oxManifest = (more: object = {}) =>
      manifest({ devDependencies: OX_DEPS, ...more })
    const OXFMT_CONFIG = 'export { default } from "kemptlint/oxfmt"\n'

    for (const manager of ["npm", "pnpm"]) {
      test(`sets up an empty repo with ${manager}, installing the tools`, async () => {
        const repo = new Repo({ ".gitignore": "" }, { isInstalled: false })
        execFileSync(
          manager,
          [manager === "npm" ? "install" : "add", "-D", join(root, tarball)],
          { cwd: repo.dir, stdio: "ignore" }
        )
        const { code, output } = await repo.init(...OX)
        assert.equal(code, 0, output)
        const { devDependencies, scripts } = repo.json("package.json")
        assert.match(devDependencies.oxlint, /^~1\.100\.\d+$/)
        assert.match(devDependencies["oxlint-tsgolint"], /^~7\.1\.\d+$/)
        assert.match(devDependencies.oxfmt, /^[~^]0\.85\.\d+$/)
        assert.deepEqual(
          { format: scripts.format, lint: scripts.lint },
          OX_SCRIPTS
        )

        await repo.run(manager, ["run", "format"])
        const clean = await repo.run(manager, ["run", "lint"])
        assert.equal(clean.code, 0, clean.output)

        repo.write({
          "bad.ts":
            'import { join } from "node:path"\n\nexport const answer = 42\n',
        })
        const warned = await repo.run(manager, ["run", "lint"])
        assert.notEqual(warned.code, 0)
        assert.match(warned.output, /no-unused-vars/)

        repo.write({
          "bad.ts":
            "const save = async (): Promise<void> => {\n  await Promise.resolve()\n}\n\nexport const submit = (): void => {\n  save()\n}\n",
        })
        const typed = await repo.run(manager, ["run", "lint"])
        assert.notEqual(typed.code, 0)
        assert.match(typed.output, /no-floating-promises/)

        repo.write({
          "bad.ts":
            "import { join } from 'node:path';\nimport type { Stats } from 'node:fs';\n\nexport const used = join;\nexport type S = Stats;\n",
        })
        const unformatted = await repo.run(manager, ["run", "lint"])
        assert.notEqual(unformatted.code, 0)
        const formatted = await repo.run(manager, ["run", "format"])
        assert.equal(formatted.code, 0, formatted.output)
        assert.equal(
          repo.read("bad.ts"),
          'import type { Stats } from "node:fs"\n\nimport { join } from "node:path"\n\nexport const used = join\nexport type S = Stats\n'
        )
        const fixed = await repo.run(manager, ["run", "lint"])
        assert.equal(fixed.code, 0, fixed.output)
      })
    }

    test("writes configs that pass their own checks, whatever the package's type", async () => {
      for (const [type, extension] of [
        ["module", "ts"],
        ["commonjs", "mts"],
        [undefined, "mts"],
      ]) {
        const repo = new Repo({
          "package.json": oxManifest({ type, dependencies: { next: "^16" } }),
        })
        const { code, output } = await repo.init(...OX)
        assert.equal(code, 0, output)
        assert.equal(
          repo.read(`oxlint.config.${extension}`),
          `import kemptlint from "kemptlint/oxlint"
import next from "kemptlint/oxlint/next"

export default {
  extends: [kemptlint, next],
  ignorePatterns: ["**/node_modules"],
  options: { typeAware: true },
}
`
        )
        assert.equal(repo.read(`oxfmt.config.${extension}`), OXFMT_CONFIG)
        const format = await repo.run("npm", ["run", "format"])
        assert.equal(repo.read(`oxfmt.config.${extension}`), OXFMT_CONFIG)
        const lint = await repo.run("npm", ["run", "lint"])
        assert.equal(lint.code, 0, lint.output)
        assert.doesNotMatch(format.output + lint.output, /MODULE_TYPELESS/)
      }
    })

    test("replaces older ox configs, which oxlint would refuse to run beside", async () => {
      const repo = new Repo({
        "package.json": oxManifest({ scripts: { lint: "oxlint" } }),
        ".oxlintrc.json": {},
        ".oxfmtrc.json": {},
        "packages/a/.oxlintrc.json": {},
      })
      const refused = await repo.init(...OX, "--yes")
      assert.equal(refused.code, 1)
      assert.deepEqual(repo.changed(), [])

      const { code, output } = await repo.init(...OX, "--replace")
      assert.equal(code, 0, output)
      for (const file of [
        ".oxlintrc.json",
        ".oxfmtrc.json",
        "packages/a/.oxlintrc.json",
      ]) {
        assert.equal(repo.has(file), false, file)
      }
      assert.deepEqual(repo.json("package.json").scripts, OX_SCRIPTS)
      assert.doesNotMatch(output, /No longer needed/)
    })

    test("switches from Biome and back, and says which gap lines change", async () => {
      const repo = new Repo({
        "package.json": manifest({
          devDependencies: { ...DEPS, ...OX_DEPS },
        }),
      })
      await repo.init(...BIOME)
      repo.commit()

      const there = await repo.init(...OX, "--replace")
      assert.equal(there.code, 0, there.output)
      assert.equal(repo.has("biome.json"), false)
      assert.deepEqual(repo.json("package.json").scripts, OX_SCRIPTS)
      assert.match(there.output, /Add to CODING_STANDARDS\.md: .*`enum`/)
      assert.match(
        there.output,
        /Remove from CODING_STANDARDS\.md: Declare return types/
      )
      assert.doesNotMatch(there.output, /CODING_STANDARDS\.md: Booleans/)
      assert.match(there.output, /npm uninstall @biomejs\/biome\n/)
      await repo.run("npm", ["run", "format"])
      const lint = await repo.run("npm", ["run", "lint"])
      assert.equal(lint.code, 0, lint.output)
      repo.commit()

      const back = await repo.init(...BIOME, "--replace")
      assert.equal(back.code, 0, back.output)
      assert.equal(repo.has("oxlint.config.ts"), false)
      assert.equal(repo.has("oxfmt.config.ts"), false)
      assert.deepEqual(repo.json("package.json").scripts, SCRIPTS)
      assert.match(
        back.output,
        /npm uninstall (?=.*\boxlint\b)(?=.*oxlint-tsgolint)(?=.*oxfmt)/
      )
    })

    test("re-running says nothing is missing, or adds only what is", async () => {
      const repo = new Repo({ "package.json": oxManifest() })
      await repo.init(...OX)
      const own = repo
        .read("oxlint.config.ts")
        .replace(
          "  options",
          '  rules: { "eslint/no-console": "off" },\n  options'
        )
      repo.write({ "oxlint.config.ts": own })
      repo.commit()
      const again = await repo.init(...OX)
      assert.equal(again.code, 0, again.output)
      assert.match(again.output, /nothing is missing/i)
      assert.deepEqual(repo.changed(), [])

      rmSync(join(repo.dir, "oxfmt.config.ts"))
      repo.commit()
      const { code, output } = await repo.init(...OX, "--next")
      assert.equal(code, 0, output)
      assert.equal(repo.read("oxlint.config.ts"), own)
      assert.equal(repo.read("oxfmt.config.ts"), OXFMT_CONFIG)
      assert.match(output, /import next from "kemptlint\/oxlint\/next"/)
    })

    test("keeps the lowest supported oxlint and oxfmt, and updates older ones", async () => {
      for (const [name, spec, isKept] of [
        ["oxlint", "~1.99.0", true],
        ["oxlint", "~1.98.0", false],
        ["oxfmt", "~0.84.0", true],
        ["oxfmt", "~0.83.0", false],
      ] as const) {
        const repo = new Repo(
          {
            "package.json": oxManifest({
              devDependencies: { ...OX_DEPS, [name]: spec },
            }),
          },
          { isInstalled: false }
        )
        const { code, output } = await repo.init(...OX, "--no-install")
        assert.equal(code, 0, output)
        assert.equal(
          output.includes(`npm install --save-dev ${name}@${OX_DEPS[name]}`),
          !isKept,
          output
        )
      }
    })

    test("re-running keeps an oxfmt config of the repo's own, and says so", async () => {
      const repo = new Repo({ "package.json": oxManifest() })
      await repo.init(...OX)
      rmSync(join(repo.dir, "oxfmt.config.ts"))
      repo.write({ ".oxfmtrc.json": { semi: true } })
      repo.commit()
      const { code, output } = await repo.init(...OX)
      assert.equal(code, 0, output)
      assert.deepEqual(repo.changed(), [])
      assert.match(output, /\.oxfmtrc\.json doesn't use kemptlint/)
    })

    test("lists tsconfig options TypeScript 7 removed, in every package", async () => {
      const files = {
        "package.json": oxManifest({ workspaces: ["packages/*"] }),
        "tsconfig.json": {
          compilerOptions: { baseUrl: ".", module: "esnext" },
        },
        "packages/a/package.json": { name: "a" },
        "packages/a/tsconfig.build.json": {
          compilerOptions: { esModuleInterop: false, moduleResolution: "Node" },
        },
        "packages/b/tsconfig.json": {
          compilerOptions: {
            esModuleInterop: true,
            moduleResolution: "bundler",
          },
        },
      }
      const repo = new Repo(files)
      const { code, output } = await repo.init(...OX)
      assert.equal(code, 0, output)
      assert.match(output, /baseUrl \("\."\) in tsconfig\.json/)
      assert.match(
        output,
        /moduleResolution \("Node"\) in packages\/a\/tsconfig\.build\.json/
      )
      assert.match(output, /esModuleInterop \(false\)/)
      assert.doesNotMatch(output, /packages\/b/)
      assert.match(repo.read("oxlint.config.ts"), /typeAware: true/)

      const biome = new Repo(files)
      assert.doesNotMatch((await biome.init(...BIOME)).output, /baseUrl/)
    })
  })

  describe("tsconfig", () => {
    const withTsconfig = async (
      tsconfig: string | object,
      more: Files = {},
      ...flags: string[]
    ) => {
      const repo = new Repo({
        "package.json": manifest(),
        "tsconfig.json": tsconfig,
        ...more,
      })
      const { code, output } = await repo.init(...BIOME, ...flags)
      assert.equal(code, 0, output)
      return { output, repo }
    }

    test("goes last in extends, keeping comments and the repo's own options", async () => {
      const { output, repo } = await withTsconfig(
        '{\n  // shared\n  "extends": "./base.json",\n  "compilerOptions": {\n    "module": "esnext", // bundled\n    "noImplicitOverride": false\n  }\n}\n',
        { "base.json": {} }
      )
      assert.equal(
        repo.read("tsconfig.json"),
        '{\n  // shared\n  "extends": ["./base.json", "kemptlint/tsconfig"],\n  "compilerOptions": {\n    "module": "esnext", // bundled\n    "noImplicitOverride": false\n  }\n}\n'
      )
      assert.match(output, /noImplicitOverride/)
    })

    test("joins a list of bases, written on one line or several", async () => {
      const bases = { "a.json": {}, "b.json": {} }
      const options = '"compilerOptions": { "module": "esnext" }'
      const oneLine = await withTsconfig(
        `{ "extends": ["./a.json", "./b.json"], ${options} }\n`,
        bases
      )
      assert.equal(
        oneLine.repo.read("tsconfig.json"),
        `{ "extends": ["./a.json", "./b.json", "kemptlint/tsconfig"], ${options} }\n`
      )
      const several = await withTsconfig(
        `{\n  "extends": [\n    "./a.json", // first\n    "./b.json"\n  ],\n  ${options}\n}\n`,
        bases
      )
      assert.equal(
        several.repo.read("tsconfig.json"),
        `{\n  "extends": [\n    "./a.json", // first\n    "./b.json",\n    "kemptlint/tsconfig"\n  ],\n  ${options}\n}\n`
      )
    })

    test("is added when there was no extends", async () => {
      const { repo } = await withTsconfig({
        compilerOptions: { module: "esnext" },
      })
      assert.deepEqual(repo.json("tsconfig.json"), {
        extends: "kemptlint/tsconfig",
        compilerOptions: { module: "esnext" },
      })
    })

    test("--no-tsconfig skips it", async () => {
      const { repo } = await withTsconfig(
        { compilerOptions: {} },
        {},
        "--no-tsconfig"
      )
      assert.deepEqual(repo.json("tsconfig.json"), { compilerOptions: {} })
    })

    test("prefers tsconfig.base.json", async () => {
      const { repo } = await withTsconfig(
        { files: [], references: [{ path: "a" }] },
        { "tsconfig.base.json": { compilerOptions: { module: "esnext" } } }
      )
      assert.equal(
        repo.json("tsconfig.base.json").extends,
        "kemptlint/tsconfig"
      )
      assert.equal(repo.json("tsconfig.json").extends, undefined)
    })

    test("prints the line instead when the file only holds references, or there is none", async () => {
      const references = { files: [], references: [{ path: "a" }] }
      const { output, repo } = await withTsconfig(references)
      assert.deepEqual(repo.json("tsconfig.json"), references)
      assert.match(output, /"extends": "kemptlint\/tsconfig"/)

      const none = new Repo({ "package.json": manifest() })
      assert.match(
        (await none.init(...BIOME)).output,
        /"extends": "kemptlint\/tsconfig"/
      )
      assert.equal(none.has("tsconfig.json"), false)
    })

    test("is skipped, with the reason, on old TypeScript and in CommonJS packages", async () => {
      const old = await withTsconfig(
        { compilerOptions: { module: "esnext" } },
        {
          "package.json": manifest({
            devDependencies: { ...DEPS, typescript: "~5.7.3" },
          }),
        }
      )
      assert.match(old.output, /5\.8/)
      const { type: _, ...commonJs } = manifest() as Record<string, unknown>
      const cjs = await withTsconfig(
        { compilerOptions: { module: "nodenext" } },
        { "package.json": commonJs }
      )
      assert.match(cjs.output, /CommonJS/)
      const inherited = await withTsconfig(
        { extends: "./base.json" },
        { "base.json": { compilerOptions: { module: "commonjs" } } }
      )
      assert.match(inherited.output, /CommonJS/)
      for (const { repo } of [old, cjs, inherited]) {
        assert.deepEqual(repo.changed(), [
          "CODING_STANDARDS.md",
          "biome.json",
          "package.json",
        ])
      }
    })
  })
})
