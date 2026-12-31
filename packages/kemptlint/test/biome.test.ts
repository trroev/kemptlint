import type { RuleList } from "../src/shape.ts"

import assert from "node:assert/strict"
import { execFileSync, spawn, spawnSync } from "node:child_process"
import { once } from "node:events"
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, test } from "node:test"

import { conventions } from "../src/conventions.ts"
import { isSupported } from "../src/init/versions.ts"
import { ownPackage } from "../src/own-package.ts"

const fixturesDir = join(import.meta.dirname, "../../fixtures")
const list = Object.entries(conventions as RuleList)
const files = readdirSync(join(fixturesDir, "src"), {
  recursive: true,
}) as string[]
const require = createRequire(import.meta.url)

type Diagnostic = {
  category: string
  severity: string
  location: { path: string | { file: string } }
}

const checkIn = (cwd: string, binary: string, args = ["src"]) => {
  const { stdout, stderr } = spawnSync(
    binary,
    ["check", "--reporter=json", "--max-diagnostics=none", ...args],
    { cwd, encoding: "utf8", maxBuffer: 1e8 }
  )
  assert.ok(stdout.startsWith("{"), stderr)
  const found = new Map<string, Set<string>>()
  for (const { category, location, severity } of JSON.parse(stdout)
    .diagnostics as Diagnostic[]) {
    if (severity === "information" || severity === "hint") {
      continue
    }
    const path =
      typeof location.path === "string" ? location.path : location.path.file
    const file = path.replace(/^.*?src\//, "")
    found.set(
      file,
      (found.get(file) ?? new Set()).add(category.replace(/^lint\//, ""))
    )
  }
  return found
}
const check = (binary: string, ...args: string[]) =>
  checkIn(fixturesDir, binary, [...args, "src"])

const GROUPS = {
  "next.tsx": {
    rule: "performance/noImgElement",
    source: 'export const Logo = () => <img alt="Logo" src="/logo.png" />\n',
  },
  "react.tsx": {
    rule: "correctness/useJsxKeyInIterable",
    source:
      "export const Names = ({ names }: { names: string[] }) => (\n  <ul>\n    {names.map((name) => (\n      <li>{name}</li>\n    ))}\n  </ul>\n)\n",
  },
  "unit.test.ts": {
    rule: "suspicious/noFocusedTests",
    source:
      'import { expect, it } from "vitest"\n\nit.only("adds", () => {\n  expect(1 + 1).toBe(2)\n})\n',
  },
}

const groupsInCatalogRepo = (binary: string, config: object): string[] => {
  const repo = mkdtempSync(join(tmpdir(), "kemptlint-catalog-"))
  try {
    const dependencies = { next: "catalog:", react: "catalog:" }
    mkdirSync(join(repo, "node_modules"))
    symlinkSync(
      join(import.meta.dirname, ".."),
      join(repo, "node_modules/kemptlint")
    )
    writeFileSync(join(repo, "biome.json"), JSON.stringify(config))
    writeFileSync(
      join(repo, "package.json"),
      JSON.stringify({ dependencies, devDependencies: { vitest: "catalog:" } })
    )
    mkdirSync(join(repo, "src"))
    for (const [file, { source }] of Object.entries(GROUPS)) {
      writeFileSync(join(repo, "src", file), source)
    }
    const found = checkIn(repo, binary)
    return Object.entries(GROUPS)
      .filter(([file, { rule }]) => found.get(file)?.has(rule))
      .map(([file]) => file)
  } finally {
    rmSync(repo, { force: true, recursive: true })
  }
}

const repoWith = (sources: Record<string, string>, config = {}): string => {
  const repo = mkdtempSync(join(tmpdir(), "kemptlint-biome-"))
  for (const path of ["dist", "package.json"]) {
    cpSync(
      join(import.meta.dirname, "..", path),
      join(repo, "node_modules/kemptlint", path),
      { recursive: true }
    )
  }
  writeFileSync(
    join(repo, "biome.json"),
    JSON.stringify({ extends: ["kemptlint/biome"], ...config })
  )
  mkdirSync(join(repo, "src"))
  for (const [file, source] of Object.entries(sources)) {
    writeFileSync(join(repo, "src", file), source)
  }
  return repo
}

const fixUnsafely = async (binary: string, cwd: string): Promise<boolean> => {
  const child = spawn(binary, ["check", "--write", "--unsafe", "src"], {
    cwd,
    detached: true,
    stdio: "ignore",
  })
  let finished = true
  const timer = setTimeout(() => {
    finished = false
    if (child.pid !== undefined) {
      process.kill(-child.pid, "SIGKILL")
    }
  }, 10_000)
  await once(child, "exit")
  clearTimeout(timer)
  return finished
}

const pluginFiles = (binary: string, repo: string): string[] =>
  [...checkIn(repo, binary)]
    .filter(([, rules]) => rules.has("plugin"))
    .map(([file]) => file)
    .sort()

const ROOT_LIBRARY_RULES = [
  "correctness/noPlaywrightMissingAwait",
  "suspicious/noUndeclaredEnvVars",
]

const reportedInApp = (binary: string): Record<string, string[]> => {
  const repo = mkdtempSync(join(tmpdir(), "kemptlint-monorepo-"))
  const write = (path: string, content: string | object) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true })
    writeFileSync(
      join(repo, path),
      typeof content === "string" ? content : JSON.stringify(content)
    )
  }
  try {
    write("package.json", {
      devDependencies: { "@playwright/test": "^1.50.0", turbo: "^2.0.0" },
      workspaces: ["apps/*"],
    })
    write("turbo.json", { globalEnv: ["DECLARED"], tasks: { build: {} } })
    write("apps/web/package.json", { name: "web" })
    write(
      "apps/web/src/env.ts",
      "export const secret = process.env.UNDECLARED\n"
    )
    write(
      "apps/web/src/declared.ts",
      "export const declared = process.env.DECLARED\n"
    )
    write(
      "apps/web/src/home.spec.ts",
      'import { expect, test } from "@playwright/test"\n\ntest("shows a button", async ({ page }) => {\n  await page.goto("/")\n  expect(page.getByRole("button")).toBeVisible()\n})\n'
    )
    mkdirSync(join(repo, "node_modules"))
    symlinkSync(
      join(import.meta.dirname, ".."),
      join(repo, "node_modules/kemptlint")
    )
    execFileSync(
      process.execPath,
      [
        join(import.meta.dirname, "../dist/cli.js"),
        "init",
        "--toolchain=biome",
        "--yes",
        "--no-install",
      ],
      { cwd: repo, stdio: "ignore" }
    )
    return Object.fromEntries(
      [...checkIn(repo, binary, ["apps"])]
        .map(([file, rules]): [string, string[]] => [
          file,
          ROOT_LIBRARY_RULES.filter((rule) => rules.has(rule)),
        ])
        .filter(([, rules]) => rules.length > 0)
    )
  } finally {
    rmSync(repo, { force: true, recursive: true })
  }
}

const rulesOf = (id: string): string[] => {
  const entry = (conventions as RuleList)[id]?.biome
  assert.ok(entry, id)
  if ("gap" in entry) {
    return []
  }
  if ("format" in entry) {
    return ["format"]
  }
  return [...Object.keys(entry.lint), ...(entry.plugin ? ["plugin"] : [])]
}
const claimed = new Set(list.flatMap(([id]) => rulesOf(id)))

const versionOf = (name: string): string =>
  JSON.parse(
    readFileSync(
      join(import.meta.dirname, "../node_modules", name, "package.json"),
      "utf8"
    )
  ).version

test("the tested versions are the lowest supported one and one inside the range", () => {
  const { "@biomejs/biome": range = "" } = ownPackage.peerDependencies
  const [, lowest] = />=(\S+)/.exec(range) ?? []
  assert.equal(versionOf("biome-lowest"), lowest)
  assert.ok(
    isSupported("@biomejs/biome", versionOf("@biomejs/biome")),
    `widen the peer range ${range}, with a changeset`
  )
})

for (const name of ["biome-lowest", "@biomejs/biome"]) {
  const manifest = require.resolve(`${name}/package.json`)
  const binary = join(
    dirname(manifest),
    JSON.parse(readFileSync(manifest, "utf8")).bin.biome
  )
  const version = execFileSync(binary, ["--version"], {
    encoding: "utf8",
  }).trim()

  describe(version, () => {
    const found = check(binary)

    for (const [id, { biome: entry, title }] of list) {
      const own = files.filter(
        (f) => f.startsWith(`${id}.`) || f.startsWith(`${id}/`)
      )
      const reported = own.flatMap((f) => [...(found.get(f) ?? [])])
      const fromList = new Set(reported.filter((rule) => claimed.has(rule)))

      test(`${"gap" in entry ? "gap" : "covers"}: ${title}`, () => {
        assert.notEqual(own.length, 0, `no fixture for ${id}`)
        assert.deepEqual(
          [...fromList].sort(),
          rulesOf(id).sort(),
          `reported: ${reported.join(", ") || "nothing"}`
        )
      })
    }

    test("`React.FC` is reported however it's written", () => {
      const samples = files.filter((f) => f.startsWith("no-react-fc/"))
      assert.equal(samples.length, 4)
      assert.deepEqual(
        samples.filter(
          (f) => !rulesOf("no-react-fc").some((rule) => found.get(f)?.has(rule))
        ),
        []
      )
    })

    test("the plugin reports only `React.FC` and its long name", (t) => {
      const withReact = (source: string) =>
        `import type * as React from "react"\n\nexport ${source}\n`
      const repo = repoWith({
        "ignored.ts":
          'import type * as React from "react"\n\n// biome-ignore lint/plugin/no-react-fc: a reason\nexport type Title = React.FC\n',
        "named.ts":
          'import type { FC } from "react"\n\nexport type Title = FC<{ name: string }>\n',
        "nested.ts": withReact(
          "type Titles = Record<string, React.FC<{ name: string }>>"
        ),
        "other.ts": withReact("type Title = React.ComponentType"),
        "typeof.ts": withReact("type Title = typeof React.FC"),
        "value.ts":
          'import React from "react"\n\nexport const title = React.FC\n',
        "with-props.tsx": withReact(
          "const Title: React.FC<{ name: string }> = ({ name }) => <h1>{name}</h1>"
        ),
      })
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      assert.deepEqual(pluginFiles(binary, repo), [
        "nested.ts",
        "with-props.tsx",
      ])
    })

    test("`T[]` is required whatever the element type", () => {
      const samples = files.filter((f) => /^array-syntax\/.+\.ts$/.test(f))
      assert.equal(samples.length, 12)
      assert.deepEqual(
        samples.filter(
          (f) =>
            !rulesOf("array-syntax").some((rule) => found.get(f)?.has(rule))
        ),
        []
      )
    })

    test("a missing case is reported with or without a `default`", () => {
      const samples = files.filter((f) => f.startsWith("exhaustive-switch/"))
      assert.equal(samples.length, 2)
      assert.deepEqual(
        samples.filter(
          (f) =>
            !rulesOf("exhaustive-switch").some((rule) =>
              found.get(f)?.has(rule)
            )
        ),
        []
      )
    })

    test("`--unsafe` adds a missing case and finishes, also when the case shares the `default`", async (t) => {
      const withDefault = readFileSync(
        join(fixturesDir, "src/exhaustive-switch/with-default.ts"),
        "utf8"
      )
      const fixed = withDefault.replace("    default:", '    case "b":\n$&')
      const repo = repoWith({ "fixed.ts": fixed, "missing.ts": withDefault })
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      assert.ok(await fixUnsafely(binary, repo), "still running after 10 s")
      for (const file of ["fixed.ts", "missing.ts"]) {
        assert.equal(readFileSync(join(repo, "src", file), "utf8"), fixed)
      }
    })

    test("a repo can turn on the rule against cases that share the `default`", (t) => {
      const source =
        'export const label = (kind: "a" | "b"): string => {\n  switch (kind) {\n    case "a":\n      return "first"\n    case "b":\n    default:\n      return "other"\n  }\n}\n'
      const repo = repoWith(
        { "label.ts": source },
        { linter: { rules: { complexity: { noUselessSwitchCase: "error" } } } }
      )
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      assert.deepEqual(
        [...checkIn(repo, binary)],
        [["label.ts", new Set(["complexity/noUselessSwitchCase"])]]
      )
    })

    test("arrays in an `extends` or `implements` list are left alone, but not arrays inside them", (t) => {
      const repo = repoWith({
        "class.ts":
          "export abstract class Names implements ReadonlyArray<string | number> {}\n",
        "inside.ts":
          "export interface Names extends Set<Array<string | undefined>> {}\n",
        "interface.ts":
          "export interface Names extends Array<string | undefined> {}\n",
      })
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      assert.deepEqual(pluginFiles(binary, repo), ["inside.ts"])
    })

    test("a repo's own plugins run too, and a comment ignores kemptlint's", (t) => {
      const array = "export type Names = Array<string | undefined>\n"
      const repo = repoWith(
        {
          "array.ts": array,
          "ignored.ts": `// biome-ignore lint/plugin/array-syntax: a reason\n${array}`,
          "ignored-file.ts": `// biome-ignore-all lint/plugin/array-syntax: a reason\n\n${array}`,
          "own.ts": 'export const name = forbidden("Ada")\n',
        },
        { plugins: ["./own.grit"] }
      )
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      writeFileSync(
        join(repo, "own.grit"),
        'language js\n\n`forbidden($name)` as $call where {\n  register_diagnostic(span=$call, message="No.", severity="error")\n}\n'
      )
      assert.deepEqual(pluginFiles(binary, repo), ["array.ts", "own.ts"])
    })

    test("only `--unsafe` rewrites an array, because that drops comments inside the brackets", (t) => {
      const source =
        "export type Names = ReadonlyArray<\n  // Kept.\n  string | undefined\n>\n"
      const repo = repoWith({ "names.ts": source })
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      const names = join(repo, "src/names.ts")
      checkIn(repo, binary, ["--write", "src"])
      assert.equal(readFileSync(names, "utf8"), source)
      checkIn(repo, binary, ["--write", "--unsafe", "src"])
      assert.equal(
        readFileSync(names, "utf8"),
        "export type Names = readonly (string | undefined)[]\n"
      )
    })

    test("a rewritten array means the same, even inside another type", (t) => {
      const repo = repoWith({
        "types.ts":
          "type Item = { name: string } | string\n\nexport type Union = Array<string | undefined>\nexport type Rows = ReadonlyArray<string | undefined>[]\nexport type Row = ReadonlyArray<Item | undefined>[number]\n",
      })
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      checkIn(repo, binary, ["--write", "--unsafe", "src"])
      assert.equal(
        readFileSync(join(repo, "src/types.ts"), "utf8"),
        "type Item = { name: string } | string\n\nexport type Union = (string | undefined)[]\nexport type Rows = (readonly (string | undefined)[])[]\nexport type Row = (readonly (Item | undefined)[])[number]\n"
      )
    })

    test("files a framework needs may break a convention", () => {
      const exempt = files.filter(
        (f) => f.startsWith("exempt/") && /\.tsx?$/.test(f)
      )
      assert.equal(exempt.length, 22)
      assert.deepEqual(
        exempt.flatMap((f) => [...(found.get(f) ?? [])]),
        []
      )
    })

    test("without the Next config, Next's own files aren't exempt", () => {
      const withoutNext = check(binary, "--config-path=without-next.json")
      const reporting = [...withoutNext].filter(([f]) =>
        f.startsWith("exempt/")
      )
      assert.equal(reporting.length, 19)
      for (const [file, rules] of reporting) {
        assert.match(file, /^exempt\/next\//)
        assert.deepEqual([...rules], ["style/noDefaultExport"])
      }
    })

    describe("library rules, where Biome can't read the versions", () => {
      const base = ["kemptlint/biome"]

      test("the React and test rules run", () => {
        assert.deepEqual(groupsInCatalogRepo(binary, { extends: base }), [
          "react.tsx",
          "unit.test.ts",
        ])
      })

      test("the Next rules run too with the Next config", () => {
        assert.deepEqual(
          groupsInCatalogRepo(binary, {
            extends: [...base, "kemptlint/biome/next"],
          }),
          ["next.tsx", "react.tsx", "unit.test.ts"]
        )
      })

      test("a repo can opt out of the React rules", () => {
        assert.deepEqual(
          groupsInCatalogRepo(binary, {
            extends: base,
            linter: { domains: { react: "none" } },
          }),
          ["unit.test.ts"]
        )
      })
    })

    test("after `init`, the Turborepo and Playwright rules reach apps when only the root lists them", () => {
      assert.deepEqual(reportedInApp(binary), {
        "env.ts": ["suspicious/noUndeclaredEnvVars"],
        "home.spec.ts": ["correctness/noPlaywrightMissingAwait"],
      })
    })

    test("`format` leaves front matter in Markdown as it is", () => {
      for (const frontMatter of [
        "title: One line",
        "title: Several lines\ndescription: More text",
        "title: A list\ntags:\n  - first\n  - second\ndate: 2026-01-01",
        '"some-package": patch',
      ]) {
        const source = `---\n${frontMatter}\n---\n\nText.\n`
        const { stdout, stderr } = spawnSync(
          binary,
          ["format", "--stdin-file-path=src/post.md"],
          { cwd: fixturesDir, encoding: "utf8", input: source }
        )
        assert.equal(stdout, source, stderr)
      }
    })

    test("`format` rewrites formatting and import order as the conventions say", (t) => {
      const scratch = mkdtempSync(join(tmpdir(), "kemptlint-format-"))
      t.after(() => rmSync(scratch, { force: true, recursive: true }))
      const fixed = files
        .filter((f) => f.startsWith("fixed/"))
        .map((f) => f.replace("fixed/", ""))
      for (const file of fixed) {
        cpSync(join(fixturesDir, "src", file), join(scratch, file))
      }
      execFileSync(
        binary,
        [
          "check",
          "--write",
          "--linter-enabled=false",
          `--config-path=${join(fixturesDir, "biome.json")}`,
          scratch,
        ],
        { cwd: scratch, stdio: "ignore" }
      )
      for (const file of fixed) {
        const expected = readFileSync(
          join(fixturesDir, "src/fixed", file),
          "utf8"
        )
        assert.equal(readFileSync(join(scratch, file), "utf8"), expected, file)
      }
      const formats = list
        .filter(([, { biome: entry }]) => "format" in entry)
        .map(([id]) => id)
      assert.deepEqual(
        formats.filter((id) => !fixed.some((f) => f.startsWith(`${id}.`))),
        []
      )
    })

    test("the clean fixture reports nothing", () => {
      for (const file of files.filter(
        (f) => f.startsWith("clean") || f.startsWith("fixed/")
      )) {
        assert.deepEqual([...(found.get(file) ?? [])], [], file)
      }
    })
  })
}
