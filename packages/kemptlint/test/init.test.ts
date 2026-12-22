import assert from "node:assert/strict"
import { execFile, execFileSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { after, describe, test } from "node:test"

const packageDir = join(import.meta.dirname, "..")
const root = mkdtempSync(join(tmpdir(), "kemptlint-init-"))
after(() => rmSync(root, { force: true, recursive: true }))

// The tarball is what npm would publish. The build has already run, so skip prepack.
const tarball = execFileSync(
  "npm",
  ["pack", "--ignore-scripts", "--silent", "--pack-destination", root],
  {
    cwd: packageDir,
    encoding: "utf8",
  },
).trim()

/** One install of the tarball and Biome, copied into the repos that don't test installing. */
const installed = join(root, "installed")
mkdirSync(installed)
writeFileSync(join(installed, "package.json"), '{ "private": true }\n')
const biomeVersion = JSON.parse(
  readFileSync(
    join(packageDir, "node_modules/@biomejs/biome/package.json"),
    "utf8",
  ),
).version
execFileSync(
  "npm",
  [
    "install",
    "-D",
    "--no-audit",
    "--no-fund",
    join(root, tarball),
    `@biomejs/biome@${biomeVersion}`,
  ],
  {
    cwd: installed,
    stdio: "ignore",
  },
)
const { version } = JSON.parse(
  readFileSync(join(packageDir, "package.json"), "utf8"),
)
const DEPS = { "@biomejs/biome": "~2.6.10", kemptlint: `^${version}` }

type Files = Record<string, string | object>
type Result = { code: number; output: string }

let count = 0
class Repo {
  readonly dir: string

  /** A git repo with these files committed. */
  constructor(files: Files = {}, { isInstalled = true } = {}) {
    count += 1
    this.dir = join(root, `repo-${count}`)
    mkdirSync(this.dir)
    this.git("init", "-q")
    this.write({ ".gitignore": "node_modules\n", ...files })
    if (isInstalled) {
      cpSync(join(installed, "node_modules"), join(this.dir, "node_modules"), {
        recursive: true,
        verbatimSymlinks: true,
      })
    }
    this.commit()
  }

  write(files: Files): void {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(this.dir, path)), { recursive: true })
      writeFileSync(
        join(this.dir, path),
        typeof content === "string"
          ? content
          : `${JSON.stringify(content, null, 2)}\n`,
      )
    }
  }

  git(...args: string[]): string {
    return execFileSync(
      "git",
      [
        "-c",
        "user.name=t",
        "-c",
        "user.email=t@example.com",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      {
        cwd: this.dir,
        encoding: "utf8",
      },
    )
  }

  commit(): void {
    this.git("add", "-A")
    this.git("commit", "-qm", "files", "--allow-empty")
  }

  has(path: string): boolean {
    return existsSync(join(this.dir, path))
  }

  read(path: string): string {
    return readFileSync(join(this.dir, path), "utf8")
  }

  json(path: string) {
    return JSON.parse(this.read(path))
  }

  /** Files that differ from the last commit. */
  changed(): string[] {
    return this.git("status", "--porcelain", "-uall")
      .split("\n")
      .filter(Boolean)
      .map((line) => line.slice(3))
      .sort()
  }

  run(command: string, args: string[], cwd = this.dir): Promise<Result> {
    return new Promise((resolve) => {
      const env = { ...process.env, npm_config_user_agent: "npm/11.0.0" }
      const child = execFile(
        command,
        args,
        { cwd, encoding: "utf8", env },
        (error, stdout, stderr) => {
          resolve({
            code: error ? Number(error.code ?? 1) : 0,
            output: stdout + stderr,
          })
        },
      )
      child.stdin?.end()
    })
  }

  init(...args: string[]): Promise<Result> {
    return this.run(process.execPath, [
      join(installed, "node_modules/kemptlint/dist/cli.js"),
      "init",
      ...args,
    ])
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
      .filter((f) => !/^dist\/[\w/-]+\.(js|json)$/.test(f))
    assert.deepEqual(outside.sort(), [
      "CODING_STANDARDS.md",
      "LICENSE",
      "README.md",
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
      // kemptlint isn't on npm yet, so it's installed from the tarball first.
      execFileSync(
        manager,
        manager === "npm"
          ? ["install", "-D", join(root, tarball)]
          : ["add", "-D", join(root, tarball)],
        {
          cwd: repo.dir,
          stdio: "ignore",
        },
      )
      assert.ok(repo.has(lockfile))

      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      assert.match(
        repo.json("package.json").devDependencies["@biomejs/biome"],
        /^~2\.6\.\d+$/,
      )
      // pnpm 12 also adds a placeholder `test` script when it creates package.json.
      const { format, lint } = repo.json("package.json").scripts
      assert.deepEqual({ format, lint }, SCRIPTS)
      assert.deepEqual(repo.json("biome.json").extends, ["kemptlint/biome"])

      // The steps `init` prints: format, then lint. pnpm creates package.json with tabs.
      await repo.run(manager, ["run", "format"])
      const clean = await repo.run(manager, ["run", "lint"])
      assert.equal(clean.code, 0, clean.output)

      // An unused import is only a warning in Biome, and must still fail.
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
        'import { basename, join } from "node:path"\n\nexport const used = [join, basename, <any>1]\n',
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
        `npm install --save-dev kemptlint@^${version} @biomejs/biome@~2.6.10`,
      ),
      output,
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
      { isInstalled: false },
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
      /## TypeScript\n[^#]*- Declare return types on exported functions, components excepted\.\n/,
    )
    assert.match(
      standards,
      /## Naming and modules\n[^#]*- Booleans read as questions \(`isOpen`, `hasError`\)\.\n/,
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

  describe("rules for libraries whose version Biome can't read", () => {
    const domainsFor = async (files: Files) => {
      const repo = new Repo(files)
      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      return { domains: repo.json("biome.json").linter?.domains, output, repo }
    }

    test("are turned on in biome.json, whichever workspace package has them", async () => {
      const { domains, output, repo } = await domainsFor({
        "package.json": manifest({
          devDependencies: { ...DEPS, turbo: "catalog:" },
        }),
        "pnpm-workspace.yaml": "packages:\n  - packages/*\n",
        "packages/db/package.json": {
          name: "db",
          dependencies: { "drizzle-orm": "catalog:db" },
        },
        "packages/ui/package.json": {
          name: "ui",
          dependencies: { "@tanstack/vue-query": "catalog:" },
          devDependencies: { "@playwright/test": "catalog:" },
          peerDependencies: { tailwindcss: "catalog:" },
        },
      })
      assert.deepEqual(domains, {
        drizzle: "recommended",
        playwright: "recommended",
        tailwind: "recommended",
        tanstackQuery: "recommended",
        turborepo: "recommended",
      })
      assert.match(output, /drizzle, playwright, tailwind/)

      const written = repo.read("biome.json")
      await repo.run("npm", ["run", "format"])
      assert.equal(repo.read("biome.json"), written)
      const lint = await repo.run("npm", ["run", "lint"])
      assert.equal(lint.code, 0, lint.output)
    })

    test("are left to Biome when it can read the version", async () => {
      for (const spec of ["^2.0.0", "2.x", ">=1 <3", "v2.0.0", "*", ""]) {
        const { domains } = await domainsFor({
          "package.json": manifest({
            devDependencies: { ...DEPS, turbo: spec },
          }),
        })
        assert.equal(domains, undefined, `"${spec}"`)
      }
    })

    test("are turned on for every other kind of version", async () => {
      for (const spec of [
        "latest",
        "workspace:^2.0.0",
        "npm:turbo@2.0.0",
        "file:../turbo",
        "vercel/turborepo#v2.0.0",
        "https://example.com/turbo-2.0.0.tgz",
      ]) {
        const { domains } = await domainsFor({
          "package.json": manifest({
            devDependencies: { ...DEPS, turbo: spec },
          }),
        })
        assert.deepEqual(domains, { turborepo: "recommended" }, `"${spec}"`)
      }
    })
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
      const { code, output } = await repo.init("--toolchain", "eslint")
      assert.equal(code, 1)
      assert.match(output, /eslint.*biome/s)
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
      join(repo.dir, "apps/web"),
    )
    assert.equal(code, 1)
    assert.match(output, /root/)
    assert.deepEqual(repo.changed(), [])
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
      assert.match(output, /eslint \..*biome check --error-on-warnings/) // old script and new
      assert.match(output, /biome check --write --linter-enabled=false/) // the format command to add
      assert.match(output, /lint:fix/)
      assert.match(output, /packages\/a\/package\.json.*eslint src/)
      assert.match(output, /pnpm remove -w eslint prettier/)
      assert.equal(
        repo.json("packages/a/package.json").scripts.lint,
        "eslint src",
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

      for (const [repo, file] of [
        [modified, "eslint.config.js"],
        [untracked, ".prettierrc"],
        [ignored, ".prettierrc"],
      ] as const) {
        const before = repo.changed()
        const { code, output } = await repo.init(...BIOME, "--replace")
        assert.equal(code, 1, output)
        assert.ok(output.includes(file), output)
        assert.deepEqual(repo.changed(), before)
        assert.ok(repo.has(file))
      }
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
            "drizzle-orm": "catalog:",
            turbo: "catalog:",
          },
        }),
        "biome.json": config,
      })
      const { code, output } = await repo.init(...BIOME)
      assert.equal(code, 0, output)
      assert.deepEqual(repo.json("biome.json"), config)
      assert.match(output, /"drizzle": "recommended"/)
      assert.doesNotMatch(output, /turborepo/)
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
        { "base.json": {} },
      )
      assert.equal(
        repo.read("tsconfig.json"),
        '{\n  // shared\n  "extends": ["./base.json", "kemptlint/tsconfig"],\n  "compilerOptions": {\n    "module": "esnext", // bundled\n    "noImplicitOverride": false\n  }\n}\n',
      )
      assert.match(output, /noImplicitOverride/)
    })

    test("joins a list of bases, written on one line or several", async () => {
      const bases = { "a.json": {}, "b.json": {} }
      const options = '"compilerOptions": { "module": "esnext" }'
      const oneLine = await withTsconfig(
        `{ "extends": ["./a.json", "./b.json"], ${options} }\n`,
        bases,
      )
      assert.equal(
        oneLine.repo.read("tsconfig.json"),
        `{ "extends": ["./a.json", "./b.json", "kemptlint/tsconfig"], ${options} }\n`,
      )
      const several = await withTsconfig(
        `{\n  "extends": [\n    "./a.json", // first\n    "./b.json"\n  ],\n  ${options}\n}\n`,
        bases,
      )
      assert.equal(
        several.repo.read("tsconfig.json"),
        `{\n  "extends": [\n    "./a.json", // first\n    "./b.json",\n    "kemptlint/tsconfig"\n  ],\n  ${options}\n}\n`,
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
        "--no-tsconfig",
      )
      assert.deepEqual(repo.json("tsconfig.json"), { compilerOptions: {} })
    })

    test("prefers tsconfig.base.json", async () => {
      const { repo } = await withTsconfig(
        { files: [], references: [{ path: "a" }] },
        { "tsconfig.base.json": { compilerOptions: { module: "esnext" } } },
      )
      assert.equal(
        repo.json("tsconfig.base.json").extends,
        "kemptlint/tsconfig",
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
        /"extends": "kemptlint\/tsconfig"/,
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
        },
      )
      assert.match(old.output, /5\.8/)
      const { type: _, ...commonJs } = manifest() as Record<string, unknown>
      const cjs = await withTsconfig(
        { compilerOptions: { module: "nodenext" } },
        { "package.json": commonJs },
      )
      assert.match(cjs.output, /CommonJS/)
      const inherited = await withTsconfig(
        { extends: "./base.json" },
        { "base.json": { compilerOptions: { module: "commonjs" } } },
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
