import type { RuleList } from "../src/shape.ts"

import assert from "node:assert/strict"
import { execFileSync, spawnSync } from "node:child_process"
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
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, test } from "node:test"

import { conventions } from "../src/conventions.ts"
import { isSupported } from "../src/init/versions.ts"
import { ownPackage } from "../src/own-package.ts"

const fixturesDir = join(import.meta.dirname, "../../fixtures")
const modules = join(import.meta.dirname, "../node_modules")
const list = Object.entries(conventions as RuleList)
const files = readdirSync(join(fixturesDir, "src"), {
  recursive: true,
}) as string[]

const TOOLS = ["oxlint", "oxlint-tsgolint", "oxfmt"] as const
type Name = (typeof TOOLS)[number]

const manifestOf = (name: string) =>
  JSON.parse(readFileSync(join(modules, name, "package.json"), "utf8"))

type Tools = {
  oxlint: (cwd: string, ...args: string[]) => string
  oxfmt: (cwd: string, ...args: string[]) => string
}

const toolsFrom = (suffix: string): Tools => {
  const binary = (name: Name, command: string) =>
    join(
      modules,
      `${name}${suffix}`,
      manifestOf(`${name}${suffix}`).bin[command]
    )
  const env = {
    ...process.env,
    OXLINT_TSGOLINT_PATH: binary("oxlint-tsgolint", "tsgolint"),
  }
  const runner =
    (path: string) =>
    (cwd: string, ...args: string[]) => {
      const { stderr, stdout } = spawnSync(process.execPath, [path, ...args], {
        cwd,
        encoding: "utf8",
        env,
        maxBuffer: 1e8,
      })
      assert.equal(stderr, "")
      return stdout
    }
  return {
    oxfmt: runner(binary("oxfmt", "oxfmt")),
    oxlint: runner(binary("oxlint", "oxlint")),
  }
}

const PLUGINS: Record<string, string> = {
  next: "nextjs",
  "react-hooks": "react",
}

const check = (
  { oxfmt, oxlint }: Tools,
  { args = [], cwd = fixturesDir }: { args?: string[]; cwd?: string } = {}
) => {
  const found = new Map<string, Set<string>>()
  const add = (path: string, rule: string) => {
    const file = path.replace(/^.*?src\//, "")
    found.set(file, (found.get(file) ?? new Set()).add(rule))
  }
  const report = oxlint(cwd, "--format=json", ...args, "src")
  assert.ok(report.startsWith("{"), report)
  for (const { code, filename, message } of JSON.parse(report).diagnostics) {
    const [, plugin = "", rule] = /^(.+)\((.+)\)$/.exec(code ?? "") ?? []
    add(filename, rule ? `${PLUGINS[plugin] ?? plugin}/${rule}` : message)
  }
  const unformatted = oxfmt(cwd, "--list-different", "src")
  for (const path of unformatted.split("\n").filter(Boolean)) {
    add(path, "format")
  }
  return found
}

const rulesOf = (id: string): string[] => {
  const entry = (conventions as RuleList)[id]?.oxlint
  assert.ok(entry, id)
  if ("gap" in entry) {
    return []
  }
  return "format" in entry ? ["format"] : Object.keys(entry.lint)
}
const claimed = new Set(list.flatMap(([id]) => rulesOf(id)))

const repoWith = (sources: Record<string, string>, config: string): string => {
  const repo = mkdtempSync(join(tmpdir(), "kemptlint-ox-"))
  mkdirSync(join(repo, "node_modules"))
  symlinkSync(
    join(import.meta.dirname, ".."),
    join(repo, "node_modules/kemptlint")
  )
  const all = {
    "oxfmt.config.ts": 'export { default } from "kemptlint/oxfmt"\n',
    "oxlint.config.ts": config,
    "package.json": '{ "type": "module" }\n',
    ...Object.fromEntries(
      Object.entries(sources).map(([file, text]) => [`src/${file}`, text])
    ),
  }
  for (const [file, text] of Object.entries(all)) {
    mkdirSync(dirname(join(repo, file)), { recursive: true })
    writeFileSync(join(repo, file), text)
  }
  return repo
}

const configWith = (more = "") =>
  `import kemptlint from "kemptlint/oxlint"\n\nexport default { extends: [kemptlint], options: { typeAware: true }, ${more} }\n`

const RULES_OF_REACT = {
  "error-boundaries":
    "const Child = () => <p>Child</p>\nexport const Safe = () => {\n  try {\n    return <Child />\n  } catch {\n    return null\n  }\n}\n",
  globals:
    "let count = 0\nexport const Counter = () => {\n  count = 1\n  return <p>{count}</p>\n}\n",
  immutability:
    'export const Title = (props: { name: string }) => {\n  props.name = "Ada"\n  return <h1>{props.name}</h1>\n}\n',
  "preserve-manual-memoization":
    'import { useMemo } from "react"\ntype Props = { a: { x: { y: number } } }\nexport const useList = ({ a }: Props) => useMemo(() => [a.x.y], [a?.x.y])\n',
  purity:
    "export const Clock = () => {\n  const now = Date.now()\n  return <p>{now}</p>\n}\n",
  refs: 'import { useRef } from "react"\nexport const Box = () => {\n  const ref = useRef(0)\n  return <p>{ref.current}</p>\n}\n',
  "rules-of-hooks":
    'import { useState } from "react"\nexport const Maybe = ({ isOn }: { isOn: boolean }) => {\n  if (isOn) {\n    const [value] = useState(1)\n    return <p>{value}</p>\n  }\n  return null\n}\n',
  "set-state-in-effect":
    'import { useEffect, useState } from "react"\nexport const Name = ({ name }: { name: string }) => {\n  const [value, setValue] = useState("")\n  useEffect(() => {\n    setValue(name)\n  }, [name])\n  return <p>{value}</p>\n}\n',
  "set-state-in-render":
    'import { useState } from "react"\nexport const Loop = () => {\n  const [value, setValue] = useState(0)\n  setValue(1)\n  return <p>{value}</p>\n}\n',
  "static-components":
    "export const Outer = () => {\n  const Inner = () => <p>inner</p>\n  return <Inner />\n}\n",
  "use-memo":
    'import { useMemo } from "react"\nexport const Sum = ({ n }: { n: number }) => {\n  const sum = useMemo(async () => n + 1, [n])\n  return <p>{String(sum)}</p>\n}\n',
}

test("the tested versions are the lowest supported ones and ones inside the range", () => {
  for (const name of TOOLS) {
    const range = ownPackage.peerDependencies[name] ?? ""
    const [, lowest] = />=(\S+)/.exec(range) ?? []
    assert.equal(manifestOf(`${name}-lowest`).version, lowest)
    assert.ok(
      isSupported(name, manifestOf(name).version),
      `${name}: move the peer range ${range}, with a changeset`
    )
  }
})

for (const suffix of ["-lowest", ""]) {
  const tools = toolsFrom(suffix)
  const versions = TOOLS.map(
    (name) => `${name} ${manifestOf(`${name}${suffix}`).version}`
  )

  describe(versions.join(", "), () => {
    const found = check(tools)

    for (const [id, { oxlint: entry, title }] of list) {
      const own = files.filter(
        (f) => f.startsWith(`${id}.`) || f.startsWith(`${id}/`)
      )
      const reported = own.flatMap((f) => [...(found.get(f) ?? [])])
      const fromList = [
        ...new Set(reported.filter((rule) => claimed.has(rule))),
      ]

      test(`${"gap" in entry ? "gap" : "covers"}: ${title}`, () => {
        assert.notEqual(own.length, 0, `no fixture for ${id}`)
        const message = `reported: ${reported.join(", ") || "nothing"}`
        const allowed = rulesOf(id)
        assert.deepEqual(
          fromList.filter((rule) => !allowed.includes(rule)),
          [],
          message
        )
        assert.equal(fromList.length > 0, !("gap" in entry), message)
      })
    }

    test("the React Compiler convention's rules each catch their own violation", (t) => {
      const repo = repoWith(
        Object.fromEntries(
          Object.entries(RULES_OF_REACT).map(([rule, source]) => [
            `${rule}.tsx`,
            source,
          ])
        ),
        configWith()
      )
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      const reported = check(tools, { cwd: repo })
      const rules = Object.keys(RULES_OF_REACT)
      assert.deepEqual(
        rules.filter(
          (rule) => !reported.get(`${rule}.tsx`)?.has(`react/${rule}`)
        ),
        []
      )
      assert.deepEqual(
        rulesOf("react-compiler").sort(),
        rules.map((rule) => `react/${rule}`).sort()
      )
    })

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
      const withoutNext = check(tools, { args: ["--config=without-next.ts"] })
      const reporting = [...withoutNext].filter(([f]) =>
        f.startsWith("exempt/")
      )
      assert.equal(reporting.length, 19)
      for (const [file, rules] of reporting) {
        assert.match(file, /^exempt\/next\//)
        assert.deepEqual([...rules], ["import/no-default-export"])
      }
    })

    test("the React and test rules always run, the Next ones only with the Next config", (t) => {
      const sources = {
        "next.tsx":
          'export const Logo = () => <img alt="Logo" src="/logo.png" />\n',
        "react.tsx":
          "export const Names = ({ names }: { names: string[] }) => (\n  <ul>\n    {names.map((name) => (\n      <li>{name}</li>\n    ))}\n  </ul>\n)\n",
        "unit.test.ts":
          'import { expect, it } from "vitest"\n\nit.only("adds", () => {\n  expect(1 + 1).toBe(2)\n})\n',
      }
      const base = repoWith(sources, configWith())
      const next = repoWith(
        sources,
        'import kemptlint from "kemptlint/oxlint"\nimport next from "kemptlint/oxlint/next"\n\nexport default { extends: [kemptlint, next], options: { typeAware: true } }\n'
      )
      t.after(() => {
        rmSync(base, { force: true, recursive: true })
        rmSync(next, { force: true, recursive: true })
      })
      const always = {
        "react.tsx": ["react/jsx-key"],
        "unit.test.ts": ["vitest/no-focused-tests"],
      }
      const report = (cwd: string) =>
        Object.fromEntries(
          [...check(tools, { cwd })].map(([file, rules]) => [file, [...rules]])
        )
      assert.deepEqual(report(base), always)
      assert.deepEqual(report(next), {
        "next.tsx": ["nextjs/no-img-element"],
        ...always,
      })
    })

    test("`__dirname` is allowed in CommonJS files, and a repo can turn a rule off", (t) => {
      const sources = {
        "log.ts": 'console.log("hello")\n',
        "paths.cjs": "module.exports = { here: __dirname }\n",
        "paths.js": "export const here = __dirname\n",
      }
      const repo = repoWith(
        sources,
        configWith('rules: { "eslint/no-console": "off" }')
      )
      t.after(() => rmSync(repo, { force: true, recursive: true }))
      const reported = check(tools, { cwd: repo })
      assert.deepEqual([...reported.keys()], ["paths.js"])
    })

    test("`format` rewrites formatting and import order, and `oxlint --fix` sorts named imports", (t) => {
      const scratch = mkdtempSync(join(fixturesDir, "scratch-"))
      t.after(() => rmSync(scratch, { force: true, recursive: true }))
      const fixed = files
        .filter((f) => f.startsWith("fixed/"))
        .map((f) => f.replace("fixed/", ""))
      for (const file of fixed) {
        cpSync(join(fixturesDir, "src", file), join(scratch, file))
      }
      const read = (dir: string, file: string) =>
        readFileSync(join(dir, file), "utf8")
      const wrong = () =>
        fixed.filter(
          (file) =>
            read(scratch, file) !== read(join(fixturesDir, "src/fixed"), file)
        )

      tools.oxfmt(fixturesDir, scratch)
      assert.deepEqual(wrong(), ["sorted-named-imports.ts"])
      tools.oxlint(fixturesDir, "--fix", scratch)
      assert.deepEqual(wrong(), [])

      const formats = list
        .filter(([, { oxlint: entry }]) => "format" in entry)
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

test("the README's own import group works, and the configs have types a strict repo can use", (t) => {
  const repo = repoWith({ "a.ts": "export const a = 1\n" }, configWith())
  t.after(() => rmSync(repo, { force: true, recursive: true }))
  const examples = [
    ...readFileSync(join(import.meta.dirname, "../README.md"), "utf8").matchAll(
      /```ts\n([\s\S]*?)```/g
    ),
  ].map(([, code = ""]) => code)
  const example = examples.find((code) => code.includes("@repo/**")) ?? ""
  assert.ok(example)
  writeFileSync(join(repo, "oxfmt.config.ts"), example)
  writeFileSync(
    join(repo, "src/groups.ts"),
    'import { b } from "@repo/ui"\nimport { z } from "zod"\n\nimport { a } from "./a"\n\nexport const used = [a, b, z]\n'
  )
  toolsFrom("").oxfmt(repo, "src/groups.ts")
  assert.match(
    readFileSync(join(repo, "src/groups.ts"), "utf8"),
    /^import \{ z \} from "zod"\n\nimport \{ b \} from "@repo\/ui"\n\nimport \{ a \}/
  )
  writeFileSync(
    join(repo, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        module: "nodenext",
        noEmit: true,
        skipLibCheck: true,
        strict: true,
        types: [],
      },
      include: ["*.ts"],
    })
  )
  const output = execFileSync(
    process.execPath,
    [join(modules, "typescript/lib/tsc.js"), "-p", "."],
    { cwd: repo, encoding: "utf8" }
  )
  assert.equal(output, "")
})
