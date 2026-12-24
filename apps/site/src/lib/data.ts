import type { Convention as Source, Toolchain } from "../../../../packages/kemptlint/src/shape.ts"

import { conventions as source } from "../../../../packages/kemptlint/src/conventions.ts"
import raw from "../../../../packages/kemptlint/src/conventions.ts?raw"

export type { Toolchain }
export const TOOLCHAINS = ["biome", "oxlint", "eslint"] as const
export const LABEL = { biome: "Biome", eslint: "ESLint + Prettier", oxlint: "oxlint + oxfmt" }
export const SHORT = { biome: "Biome", eslint: "ESLint", oxlint: "oxlint" }
export const COMMAND = "npx kemptlint init"
export const REPO = "https://github.com/trroev/kemptlint"

export type Tool = { gap: string; line: string } | { gap?: undefined; rules: string[]; notes: string[] }

/** A formatter's settings by path, such as `javascript.formatter.semicolons`. */
const settings = (value: Record<string, unknown>, path = ""): string[] =>
  Object.entries(value).flatMap(([key, v]) =>
    v && typeof v === "object" && !Array.isArray(v) ? settings(v as Record<string, unknown>, `${path}${key}.`) : `${path}${key}`)

const toTool = (entry: Source["biome"]): Tool =>
  "gap" in entry
    ? { gap: entry.gap, line: entry.line.text }
    : {
        // The README's links don't work here.
        notes: (entry.notes ?? []).map((note) => note.replace(/ See \[.*$/, "")),
        rules: "lint" in entry ? Object.keys(entry.lint) : settings(entry.format),
      }

/** The list's own `// Types` comments are its sections. */
const sectionOf = new Map<string, string>()
let current = ""
for (const line of raw.slice(raw.indexOf("export const conventions")).split("\n")) {
  current = line.match(/^ {2}\/\/ (.+)/)?.[1] ?? current
  const id = line.match(/^ {2}"?([a-z-]+)"?: \{/)?.[1]
  if (id) sectionOf.set(id, current)
}
export const SECTIONS = [...new Set(sectionOf.values())]

const seen: Record<string, number> = {}
export const conventions = Object.entries(source as Record<string, Source>).map(([id, entry], index) => {
  const section = sectionOf.get(id) ?? ""
  seen[section] = (seen[section] ?? 0) + 1
  const tools = { biome: toTool(entry.biome), eslint: toTool(entry.eslint), oxlint: toTool(entry.oxlint) }
  return {
    gaps: TOOLCHAINS.filter((t) => tools[t].gap),
    id,
    index: index + 1,
    number: `${SECTIONS.indexOf(section) + 1}.${seen[section]}`,
    section,
    title: entry.title,
    tools,
  }
})
export type Convention = (typeof conventions)[number]

export const byId = (id: string): Convention => {
  const found = conventions.find((c) => c.id === id)
  if (!found) throw new Error(`No convention ${id}`)
  return found
}
export const covered = (t: Toolchain): number => conventions.filter((c) => !c.tools[t].gap).length
export const total = conventions.length
export const gapCount = conventions.reduce((sum, c) => sum + c.gaps.length, 0)

const files = import.meta.glob("../../../../packages/fixtures/src/*.{ts,tsx}", { eager: true, import: "default", query: "?raw" })
export const fixtureOf = (id: string): { name: string; code: string } | undefined => {
  const hit = Object.entries(files).find(([path]) => path.replace(/^.*\/|\.tsx?$/g, "") === id)
  return hit && { code: String(hit[1]).trimEnd(), name: hit[0].replace(/^.*\//, "") }
}

/** Checked with all three toolchains. Drafts. */
export const GOOD: Record<string, string> = {
  "no-any": "export const parse = (value: unknown): string => String(value)",
  "no-enum": 'export type Color = "red" | "green"',
}
/** What the tools point at. */
export const MARK: Record<string, string> = { "no-any": "any", "no-enum": "enum Color" }

/**
 * Real output from biome 2.6.11, oxlint 1.99.0 and eslint 10.17.0, on 2026-12-24.
 * Shortened only where it depends on the machine: Biome's rules fill the terminal's width, and ESLint prints an absolute path.
 */
export const OUTPUT: Record<string, Record<Toolchain, { command: string; exit: number; text: string }>> = {
  "no-any": {
    biome: {
      command: "biome check --error-on-warnings FILE",
      exit: 1,
      text: `src/no-any.ts:1:30 lint/suspicious/noExplicitAny ━━━━━━━━

  × Unexpected any. Specify a different type.

  > 1 │ export const parse = (value: any): string => String(value)
      │                              ^^^
    2 │

  i any disables many type checking rules. Its use should be avoided.

  i Replace any with a specific type. If the type is not known, use unknown and narrow it before using the value.

Checked 1 file in 9ms. No fixes applied.
Found 1 error.`,
    },
    eslint: {
      command: "eslint --max-warnings 0 FILE",
      exit: 1,
      text: `src/no-any.ts
  1:30  error  Unexpected any. Specify a different type  @typescript-eslint/no-explicit-any

✖ 1 problem (1 error, 0 warnings)`,
    },
    oxlint: {
      command: "oxlint --deny-warnings FILE",
      exit: 1,
      text: "src/no-any.ts:1:30: error typescript(no-explicit-any): Unexpected `any`. Specify a different type. help: Use `unknown` instead, this will force you to explicitly, and safely, assert the type is correct.",
    },
  },
  "no-enum": {
    biome: {
      command: "biome check --error-on-warnings FILE",
      exit: 1,
      text: `src/no-enum.ts:1:8 lint/style/noEnum ━━━━━━━━━━━━━━━━

  × Don't use enum

  > 1 │ export enum Color {
      │        ^^^^^^^^^^^^
  > 2 │   Red = "red",
  > 3 │ }
      │ ^
    4 │

  i TypeScript enums are not a type-level extension to JavaScript like type annotations or definitions. Users may wish to disable non-type-level extensions to use bundlers or compilers that only strip types.

  i Use JavaScript objects or TypeScript unions instead.

Checked 1 file in 3ms. No fixes applied.
Found 1 error.`,
    },
    eslint: {
      command: "eslint --max-warnings 0 FILE",
      exit: 1,
      text: `src/no-enum.ts
  1:8  error  Use a union of string literals or an \`as const\` object  no-restricted-syntax

✖ 1 problem (1 error, 0 warnings)`,
    },
    oxlint: {
      command: "oxlint --deny-warnings FILE && oxfmt --check FILE",
      exit: 0,
      text: `Checking formatting...

All matched files use the correct format.
Finished in 24ms on 1 files using 10 threads.`,
    },
  },
}

/** Real output of `init --toolchain oxlint --yes` with kemptlint 0.2.0, after the install log. */
export const INIT_LOG = [
  "Installed kemptlint, oxlint, oxlint-tsgolint, oxfmt.",
  "Wrote oxlint.config.ts.",
  "Wrote oxfmt.config.ts.",
  "Set the lint script: oxlint --deny-warnings && oxfmt --check",
  "Set the format script: oxfmt",
  "Extended kemptlint/tsconfig in tsconfig.json.",
  "Wrote CODING_STANDARDS.md.",
]
export const INIT_NEXT = "Next: pnpm run format, then pnpm run lint, then your type check."
/** `node --test` in packages/kemptlint, on 2026-12-24. */
export const TESTS = 492
