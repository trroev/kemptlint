import type { RuleList } from "../src/shape.ts"

import assert from "node:assert/strict"
import { execFile } from "node:child_process"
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
import { after, describe, test } from "node:test"

import { conventions } from "../src/conventions.ts"
import { isSupported } from "../src/init/versions.ts"
import { ownPackage } from "../src/own-package.ts"

const packageDir = join(import.meta.dirname, "..")
const fixturesDir = join(packageDir, "../fixtures")
const lowestDir = join(packageDir, "../eslint-lowest")
const list = Object.entries(conventions as RuleList)
const files = readdirSync(join(fixturesDir, "src"), {
  recursive: true,
}) as string[]

const PEERS = Object.keys(ownPackage.peerDependencies).filter((name) =>
  /eslint|prettier|globals/.test(name),
)

const temporary = mkdtempSync(join(tmpdir(), "kemptlint-eslint-"))
after(() => rmSync(temporary, { force: true, recursive: true }))

const manifestIn = (home: string, name: string) =>
  JSON.parse(
    readFileSync(join(home, "node_modules", name, "package.json"), "utf8"),
  )

/** Plugins resolve from where kemptlint really is, so the lowest ones need their own copy. */
const lowestKemptlint = join(lowestDir, "node_modules/kemptlint")
rmSync(lowestKemptlint, { force: true, recursive: true })
for (const path of ["dist", "package.json"]) {
  cpSync(join(packageDir, path), join(lowestKemptlint, path), {
    recursive: true,
  })
}

type Sources = Record<string, string>
type Home = { dir: string; kemptlint: string }

const HOMES: Home[] = [
  { dir: lowestDir, kemptlint: lowestKemptlint },
  { dir: packageDir, kemptlint: packageDir },
]

const TSCONFIG = JSON.stringify({
  compilerOptions: {
    jsx: "react-jsx",
    module: "preserve",
    noEmit: true,
    paths: { "@/*": ["./src/*"] },
    strict: true,
    types: [],
  },
  include: ["src"],
})

const BASE =
  'import kemptlint from "kemptlint/eslint"\n\nexport default [...kemptlint]\n'
const NEXT =
  'import kemptlint from "kemptlint/eslint"\nimport next from "kemptlint/eslint/next"\n\nexport default [...kemptlint, ...next]\n'

let count = 0

/** A repo with these files, and configs that use kemptlint. */
const repoWith = (
  { dir, kemptlint }: Home,
  sources: Sources,
  config = BASE,
): string => {
  count += 1
  const repo = join(temporary, `repo-${count}`)
  mkdirSync(join(repo, "node_modules/@types"), { recursive: true })
  const link = (target: string, name: string) =>
    symlinkSync(target, join(repo, "node_modules", name))
  link(kemptlint, "kemptlint")
  link(join(dir, "node_modules/typescript-eslint"), "typescript-eslint")
  link(join(dir, "node_modules/eslint"), "eslint")
  link(join(fixturesDir, "node_modules/react"), "react")
  link(join(fixturesDir, "node_modules/@types/react"), "@types/react")
  const all = {
    "eslint.config.js": config,
    "package.json":
      '{ "type": "module", "dependencies": { "react": "^19.0.0" } }\n',
    "prettier.config.js": 'export { default } from "kemptlint/prettier"\n',
    "tsconfig.json": TSCONFIG,
    ...sources,
  }
  for (const [file, text] of Object.entries(all)) {
    mkdirSync(dirname(join(repo, file)), { recursive: true })
    writeFileSync(join(repo, file), text)
  }
  return repo
}

/** The README example that mentions this. */
const exampleWith = (text: string): string => {
  const readme = readFileSync(join(packageDir, "README.md"), "utf8")
  const example = [...readme.matchAll(/```js\n([\s\S]*?)```/g)]
    .map(([, code = ""]) => code)
    .find((code) => code.includes(text))
  assert.ok(example, `no README example with ${text}`)
  return example
}

type Run = { code: number; stderr: string; stdout: string }

const run = (
  { dir }: Home,
  cwd: string,
  ...[tool, ...args]: ["eslint" | "prettier", ...string[]]
): Promise<Run> => {
  const { bin } = manifestIn(dir, tool)
  const path = join(
    dir,
    "node_modules",
    tool,
    typeof bin === "string" ? bin : bin[tool],
  )
  return new Promise((resolve) => {
    execFile(
      process.execPath,
      [path, ...args],
      { cwd, encoding: "utf8", maxBuffer: 1e8 },
      (error, stdout, stderr) => {
        resolve({ code: error ? Number(error.code) : 0, stderr, stdout })
      },
    )
  })
}

/** Several conventions share these rules, so only the message says which one it is. */
const SHARED = ["no-restricted-syntax", "@typescript-eslint/naming-convention"]

type Found = Map<string, Set<string>>

/** Runs both tools once. Returns the rules reported per file, relative to `src`. */
const check = async (
  home: Home,
  cwd: string,
  configs = cwd,
): Promise<Found> => {
  const found: Found = new Map()
  const add = (path: string, rule: string) => {
    const file = path.replaceAll("\\", "/").replace(/^.*?\/?src\//, "")
    found.set(file, (found.get(file) ?? new Set()).add(rule))
  }
  const [lint, unformatted] = await Promise.all([
    run(
      home,
      cwd,
      "eslint",
      "--format=json",
      `--config=${join(configs, "eslint.config.js")}`,
      "src",
    ),
    run(
      home,
      cwd,
      "prettier",
      "--list-different",
      `--config=${join(configs, "prettier.config.js")}`,
      "src",
    ),
  ])
  assert.ok(lint.stdout.startsWith("["), lint.stderr)
  for (const { filePath, messages } of JSON.parse(lint.stdout)) {
    for (const { message, ruleId } of messages) {
      add(
        filePath.slice(filePath.lastIndexOf("/src/")),
        SHARED.includes(ruleId) || !ruleId ? `${ruleId}: ${message}` : ruleId,
      )
    }
  }
  assert.equal(unformatted.stderr, "")
  for (const path of unformatted.stdout.split("\n").filter(Boolean)) {
    add(path, "format")
  }
  return found
}

const entriesOf = (found: Found | undefined) =>
  Object.fromEntries(
    [...(found ?? [])]
      .map(([file, rules]) => [file, [...rules].sort()] as const)
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )

/** What tells apart the conventions that share a rule. */
const MESSAGES: Record<string, RegExp> = {
  "boolean-names": /^@typescript-eslint\/naming-convention: Variable name/,
  "generic-names":
    /^@typescript-eslint\/naming-convention: Type Parameter name/,
  "no-async-client-components": /^no-restricted-syntax: .*`async`/,
  "no-enum": /^no-restricted-syntax: .*union/,
  "no-evolving-types": /^no-restricted-syntax: .*`let`/,
}

const ruleName = (reported: string) => reported.split(": ")[0] ?? ""

const rulesOf = (id: string): string[] => {
  const entry = (conventions as RuleList)[id]?.eslint
  assert.ok(entry, id)
  if ("gap" in entry) {
    return []
  }
  return "format" in entry ? ["format"] : Object.keys(entry.lint)
}
const claimed = new Set(list.flatMap(([id]) => rulesOf(id)))

const isOwn = (id: string, reported: string): boolean =>
  MESSAGES[id]?.test(reported) ??
  (!SHARED.includes(ruleName(reported)) &&
    rulesOf(id).includes(ruleName(reported)))

/** One violation of each rule behind the React Compiler convention. */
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
  for (const name of PEERS) {
    const range = ownPackage.peerDependencies[name] ?? ""
    const [, lowest] = />=(\S+)/.exec(range) ?? []
    assert.equal(manifestIn(lowestDir, name).version, lowest, name)
    assert.ok(
      isSupported(name, manifestIn(packageDir, name).version),
      `${name}: move the peer range ${range}, with a changeset`,
    )
  }
})

/** The tools at both ends of their peer ranges. */
for (const home of HOMES) {
  const versions = ["eslint", "typescript-eslint", "prettier"].map(
    (name) => `${name} ${manifestIn(home.dir, name).version}`,
  )

  describe(versions.join(", "), { concurrency: 4 }, async () => {
    const [found, withoutNext] = await Promise.all([
      check(home, fixturesDir, repoWith(home, {}, NEXT)),
      check(home, fixturesDir, repoWith(home, {})),
    ])

    for (const [id, { eslint: entry, title }] of list) {
      const own = files.filter(
        (f) => f.startsWith(`${id}.`) || f.startsWith(`${id}/`),
      )
      const reported = own.flatMap((f) => [...(found.get(f) ?? [])])
      const fromList = reported.filter((rule) => claimed.has(ruleName(rule)))

      test(`${"gap" in entry ? "gap" : "covers"}: ${title}`, () => {
        assert.notEqual(own.length, 0, `no fixture for ${id}`)
        const message = `reported: ${reported.join(", ") || "nothing"}`
        // Baseline rules may fire too. Another convention's rule may not.
        assert.deepEqual(
          fromList.filter((rule) => !isOwn(id, rule)),
          [],
          message,
        )
        assert.equal(fromList.length > 0, !("gap" in entry), message)
      })
    }

    test("`T[]` is required whatever the element type", () => {
      const samples = files.filter((f) => /^array-syntax\/.+\.ts$/.test(f))
      assert.equal(samples.length, 12)
      assert.deepEqual(
        samples.filter(
          (f) =>
            !rulesOf("array-syntax").some((rule) => found.get(f)?.has(rule)),
        ),
        [],
      )
    })

    test("the clean fixture reports nothing", () => {
      const clean = files.filter(
        (f) => f.startsWith("clean") || f.startsWith("fixed/"),
      )
      assert.ok(clean.includes("clean-component.tsx"))
      for (const file of clean) {
        assert.deepEqual([...(found.get(file) ?? [])], [], file)
      }
    })

    test("files a framework needs may break a convention, Next's own only with the Next config", () => {
      const exempt = files.filter(
        (f) => f.startsWith("exempt/") && /\.tsx?$/.test(f),
      )
      assert.equal(exempt.length, 22)
      assert.deepEqual(
        exempt.flatMap((f) => [...(found.get(f) ?? [])]),
        [],
      )
      const reporting = [...withoutNext].filter(([f]) =>
        f.startsWith("exempt/"),
      )
      assert.equal(reporting.length, 19)
      for (const [file, rules] of reporting) {
        assert.match(file, /^exempt\/next\//)
        assert.deepEqual([...rules], ["import-x/no-default-export"])
      }
    })

    test("the React Compiler convention's rules each catch their own violation", async () => {
      const repo = repoWith(
        home,
        Object.fromEntries(
          Object.entries(RULES_OF_REACT).map(([rule, source]) => [
            `src/${rule}.tsx`,
            source,
          ]),
        ),
      )
      const reported = await check(home, repo)
      const rules = Object.keys(RULES_OF_REACT)
      assert.deepEqual(
        rules.filter(
          (rule) => !reported.get(`${rule}.tsx`)?.has(`react-hooks/${rule}`),
        ),
        [],
      )
      assert.deepEqual(
        rulesOf("react-compiler").sort(),
        rules.map((rule) => `react-hooks/${rule}`).sort(),
      )
      // `@eslint-react` has copies of these, which are off.
      assert.deepEqual(
        [...reported.values()]
          .flatMap((names) => [...names])
          .filter((rule) =>
            rules.some((name) => rule === `@eslint-react/${name}`),
          ),
        [],
      )
    })

    test("the React rules always run, the Next ones only with the Next config", async () => {
      const sources = {
        "src/next.tsx":
          'export const Logo = () => <img alt="Logo" src="/logo.png" />\n',
        "src/react.tsx":
          "export const Names = ({ names }: { names: string[] }) => (\n  <ul>\n    {names.map((name) => (\n      <li>{name}</li>\n    ))}\n  </ul>\n)\n",
      }
      const [base, next] = await Promise.all(
        [BASE, NEXT].map((config) =>
          check(home, repoWith(home, sources, config)),
        ),
      )
      const always = { "react.tsx": ["@eslint-react/no-missing-key"] }
      assert.deepEqual(entriesOf(base), always)
      assert.deepEqual(entriesOf(next), {
        "next.tsx": ["@next/next/no-img-element"],
        ...always,
      })
    })

    test("JavaScript files need no tsconfig, and skip only what needs types", async () => {
      const repo = repoWith(home, {
        "src/log.js":
          'export const greet = (isLoud) => {\n  let text\n  if (isLoud) {\n    text = "HI"\n  }\n  console.log(text, process.argv, document.title)\n}\n',
        "src/names.js": "export const open = Math.random() > 0.5\n",
        "src/paths.cjs":
          'const { join } = require("node:path")\n\nmodule.exports = { here: join(__dirname, "a") }\n',
        "src/paths.js": "export const here = __dirname\n",
      })
      assert.deepEqual(entriesOf(await check(home, repo)), {
        "log.js": ["no-console"],
        "paths.js": ["no-restricted-globals"],
      })
    })

    test("booleans someone else named, constants and other types aren't boolean names", async () => {
      const repo = repoWith(home, {
        "src/bad.ts":
          "export const DEBUG = Math.random() > 0.5\n\nexport const toggle = (open: boolean, issue?: boolean): boolean[] => [\n  open,\n  issue ?? false,\n]\n",
        "src/good.tsx": `import { useState } from "react"

type Props = { disabled: boolean }

export const IS_DEBUG = Math.random() > 0.5

export const nothing = null

export const anything: unknown = JSON.parse("1")

export const isRound = (value: string): boolean => value === "round"

export const Button = ({ disabled }: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const { hidden } = document

  return (
    <button
      disabled={disabled || hidden}
      onClick={() => setIsOpen(!isOpen)}
      type="button"
    >
      Open
    </button>
  )
}
`,
      })
      const reported = await check(home, repo)
      assert.deepEqual([...reported.keys()], ["bad.ts"])
      const names = [...(reported.get("bad.ts") ?? [])].map(
        (rule) => /name `(\w+)`/.exec(rule)?.[1],
      )
      assert.deepEqual(names.sort(), ["DEBUG", "issue", "open"])
    })

    test("async client components are caught in every form, and only there", async () => {
      const client = (code: string) => `"use client"\n\n${code}\n`
      const body = "{\n  await Promise.resolve()\n  return <h1>Title</h1>\n}"
      const repo = repoWith(home, {
        "src/arrow.tsx": client(`export const Title = async () => ${body}`),
        "src/declared.tsx": client(`export async function Title() ${body}`),
        "src/helper.tsx": client(
          "export const load = async (): Promise<void> => {\n  await Promise.resolve()\n}",
        ),
        "src/server.tsx": `export const Title = async () => ${body}\n`,
      })
      const reported = await check(home, repo)
      assert.deepEqual([...reported.keys()].sort(), [
        "arrow.tsx",
        "declared.tsx",
      ])
    })

    test("path aliases count as local code: cycles through them are found, and they aren't packages", async () => {
      const repo = repoWith(home, {
        "src/even.ts":
          'import { isOdd } from "@/odd"\n\nexport const isEven = (n: number): boolean => n === 0 || isOdd(n - 1)\n',
        "src/odd.ts":
          'import { isEven } from "@/even"\n\nexport const isOdd = (n: number): boolean => n !== 0 && isEven(n - 1)\n',
        "src/package.ts":
          'import { useState } from "react"\n\nimport { isOdd } from "@/odd.js"\n\nexport const used = [useState, isOdd]\n',
      })
      assert.deepEqual(entriesOf(await check(home, repo)), {
        "even.ts": ["import-x/no-cycle"],
        "odd.ts": ["import-x/no-cycle"],
      })
    })

    test("a repo can turn a rule off, and add one that isn't scoped to files", async () => {
      const repo = repoWith(
        home,
        {
          "src/log.ts": 'console.log("hello")\nalert("hello")\n',
          "src/package.json": '{\n  "name": "nested"\n}\n',
        },
        'import kemptlint from "kemptlint/eslint"\n\nexport default [\n  ...kemptlint,\n  { rules: { "no-alert": "error", "no-console": "off" } },\n]\n',
      )
      assert.deepEqual(entriesOf(await check(home, repo)), {
        "log.ts": ["no-alert"],
      })
    })

    test("`format` fixes imports and formatting, and nothing else", async () => {
      const fixed = files
        .filter((f) => f.startsWith("fixed/"))
        .map((f) => f.replace("fixed/", ""))
      const other =
        '// eslint-disable-next-line no-console\nconsole.log("kept")\n\n// eslint-disable-next-line own/rule, no-alert\nvar kept = 1\n\nexport { kept }\n'
      const ignored = 'import { b, a } from "./a"\n'
      const repo = repoWith(
        home,
        {
          ...Object.fromEntries(
            fixed.map((file) => [
              `src/${file}`,
              readFileSync(join(fixturesDir, "src", file), "utf8"),
            ]),
          ),
          ".gitignore": "/generated\n",
          // Longer than a YAML parser allows, as pnpm's own keys can be.
          "pnpm-lock.yaml": `packages:\n  ? a\n  ${"a".repeat(1100)}: {}\n`,
          "generated/a.ts": ignored,
          "other/groups.ts":
            'import { b } from "@repo/ui"\nimport { z } from "zod"\nimport { a } from "./a"\n\nexport const used = [a, b, z]\n',
          // No tsconfig includes this folder.
          "other/kept.ts": other,
        },
        // The repo's own plugin has to be there, or its disable comments fail.
        exampleWith("@repo/").replace(
          "...kemptlint,",
          "...kemptlint,\n  { plugins: { own: { rules: { rule: { create: () => ({}) } } } } },",
        ),
      )
      const eslint = await run(
        home,
        repo,
        "eslint",
        "--fix",
        `--config=${join(home.kemptlint, "dist/eslint/imports.js")}`,
        ".",
      )
      assert.equal(eslint.code, 0, eslint.stdout + eslint.stderr)
      assert.equal(eslint.stdout, "")
      const prettier = await run(home, repo, "prettier", "--write", ".")
      assert.equal(prettier.code, 0, prettier.stderr)

      const read = (file: string) => readFileSync(join(repo, file), "utf8")
      assert.deepEqual(
        fixed.filter(
          (file) =>
            read(`src/${file}`) !==
            readFileSync(join(fixturesDir, "src/fixed", file), "utf8"),
        ),
        [],
      )
      assert.equal(read("other/kept.ts"), other)
      assert.match(
        read("pnpm-lock.yaml"),
        /^packages:\n {2}\? a\n {2}a+: \{\}\n$/,
      )
      assert.equal(read("generated/a.ts"), ignored)
      assert.match(
        read("other/groups.ts"),
        /^import \{ z \} from "zod"\n\nimport \{ b \} from "@repo\/ui"\n\nimport \{ a \}/,
      )
    })
  })
}
