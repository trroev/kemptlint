import type {
  Entry,
  Toolchain,
} from "../../../../packages/kemptlint/src/shape.ts"
import type { Finding, Output, ScratchRepo, Tool } from "./tools.ts"

import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { availableParallelism } from "node:os"
import { extname, join } from "node:path"

import { TOOLCHAIN_NAMES } from "../../../../packages/kemptlint/src/generate.ts"
import { TOOLCHAINS } from "../../../../packages/kemptlint/src/shape.ts"
import { entryOf } from "./conventions.ts"
import { packageDir, scratchRepo } from "./tools.ts"

const TOOLS: Record<Toolchain, { formatter: Tool; linter: Tool }> = {
  biome: { formatter: "biome", linter: "biome" },
  eslint: { formatter: "prettier", linter: "eslint" },
  oxlint: { formatter: "oxfmt", linter: "oxlint" },
}

export type Outputs = Partial<Record<Toolchain, Output>>

export type Examples = {
  mistake: string
  outputs: Outputs
  right: string
  wrong: string
}

type Page = { data: { mistake: string }; id: string }

type Source = { code: string; file: string }

type Found = { id: string; mistake: string; right: Source; wrong: Source }

const readFirst = async (
  id: string,
  stems: string[]
): Promise<Source | undefined> => {
  const path = stems
    .flatMap((stem) => [`${stem}.ts`, `${stem}.tsx`])
    .find((candidate) => existsSync(candidate))
  return path === undefined
    ? undefined
    : {
        code: await readFile(path, "utf8"),
        file: `src/${id}${extname(path)}`,
      }
}

const find = async (
  { data: { mistake }, id }: Page,
  fixtures: string
): Promise<{ found?: Found; problems: string[] }> => {
  const own = join(process.cwd(), "src/examples", id)
  const [wrong, right] = await Promise.all([
    readFirst(id, [join(own, "wrong"), join(fixtures, "src", id)]),
    readFirst(id, [join(own, "right"), join(fixtures, "src/fixed", id)]),
  ])
  const times = wrong ? wrong.code.split(mistake).length - 1 : 0
  const problems = [
    ...(wrong ? [] : [`${id}: this page has no wrong example`]),
    ...(right ? [] : [`${id}: this page has no right example`]),
    ...(wrong && times !== 1
      ? [
          `${id}: the mistake "${mistake}" must be in the wrong example once, not ${times} times`,
        ]
      : []),
  ]
  return wrong && right && problems.length === 0
    ? { found: { id, mistake, right, wrong }, problems }
    : { problems }
}

const failWith = (problems: string[]): void => {
  if (problems.length > 0) {
    throw new Error(`The examples don't hold:\n${problems.join("\n")}`)
  }
}

const claimedBy = (entry: Entry): string[] => {
  if ("gap" in entry) {
    return []
  }
  return "format" in entry
    ? ["format"]
    : [...Object.keys(entry.lint), ...(entry.plugin ? ["plugin"] : [])]
}

const findingsIn = async (
  repo: ScratchRepo
): Promise<Record<Toolchain, Finding[]>> => {
  const [biome, oxlint, oxfmt, eslint, prettier] = await Promise.all([
    repo.findings("biome"),
    repo.findings("oxlint"),
    repo.findings("oxfmt"),
    repo.findings("eslint"),
    repo.findings("prettier"),
  ])
  return {
    biome,
    eslint: [...eslint, ...prettier],
    oxlint: [...oxlint, ...oxfmt],
  }
}

const sourcesOf = (examples: Source[]): Record<string, string> =>
  Object.fromEntries(examples.map(({ code, file }) => [file, code]))

const outputsFor = async (
  { id, wrong }: Found,
  repo: ScratchRepo
): Promise<Outputs> => {
  const outputs = await Promise.all(
    TOOLCHAINS.map(async (toolchain) => {
      const entry = entryOf(id, toolchain)
      if ("gap" in entry) {
        return []
      }
      const { formatter, linter } = TOOLS[toolchain]
      const tool = "format" in entry ? formatter : linter
      return [[toolchain, await repo.output(tool, wrong.file)] as const]
    })
  )
  return Object.fromEntries(outputs.flat())
}

const mapInTurn = async <TItem, TResult>(
  items: readonly TItem[],
  work: (item: TItem) => Promise<TResult>
): Promise<TResult[]> => {
  const results: TResult[] = []
  const queue = items.entries()
  const workers = Math.ceil(availableParallelism() / 2)
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (const [index, item] of queue) {
        results[index] = await work(item)
      }
    })
  )
  return results
}

export const testExamples = async (
  pages: readonly Page[]
): Promise<Map<string, Examples>> => {
  const fixtures = await packageDir("fixtures")
  const results = await Promise.all(pages.map((page) => find(page, fixtures)))
  failWith(results.flatMap(({ problems }) => problems))
  const examples = results.flatMap(({ found }) => found ?? [])

  await using wrongRepo = await scratchRepo(
    sourcesOf(examples.map(({ wrong }) => wrong))
  )
  await using rightRepo = await scratchRepo(
    sourcesOf(examples.map(({ right }) => right))
  )
  const [caught, rejected] = await Promise.all([
    findingsIn(wrongRepo),
    findingsIn(rightRepo),
  ])
  failWith(
    examples.flatMap(({ id, right, wrong }) =>
      TOOLCHAINS.flatMap((toolchain) => {
        const name = TOOLCHAIN_NAMES[toolchain]
        const claimed = claimedBy(entryOf(id, toolchain))
        const isCaught = caught[toolchain].some(
          ({ file, rule }) => file === wrong.file && claimed.includes(rule)
        )
        const rules = rejected[toolchain]
          .filter(({ file }) => file === right.file)
          .map(({ rule }) => rule)
        return [
          ...(claimed.length === 0 || isCaught
            ? []
            : [`${id}: ${name} doesn't catch the wrong example`]),
          ...(rules.length === 0
            ? []
            : [
                `${id}: ${name} rejects the right example (${[...new Set(rules)].join(", ")})`,
              ]),
        ]
      })
    )
  )

  return new Map(
    await mapInTurn(
      examples,
      async (example) =>
        [
          example.id,
          {
            mistake: example.mistake,
            outputs: await outputsFor(example, wrongRepo),
            right: example.right.code.trimEnd(),
            wrong: example.wrong.code.trimEnd(),
          },
        ] as const
    )
  )
}
