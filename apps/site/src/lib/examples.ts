import type {
  Entry,
  Toolchain,
} from "../../../../packages/kemptlint/src/shape.ts"
import type { Finding, Output, ScratchRepo, Tool } from "./tools.ts"

import { existsSync } from "node:fs"
import { readdir, readFile } from "node:fs/promises"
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

export type ShownFile = { code: string[]; name: string[] }

export type Examples = {
  outputs: Outputs
  right: ShownFile[]
  wrong: ShownFile[]
}

type Page = {
  data: {
    fixture?: string | undefined
    mistake?: string | string[] | undefined
  }
  id: string
}

type SourceFile = { code: string; file: string; name?: string }

type Source = { files: SourceFile[]; target: string }

type Found = { id: string; mistakes: string[]; right: Source; wrong: Source }

const splitAtMistakes = (text: string, mistakes: string[]): string[] => {
  if (mistakes.length === 0) {
    return [text]
  }
  const longestFirst = mistakes.toSorted((a, b) => b.length - a.length)
  return text.split(
    new RegExp(`(${longestFirst.map(RegExp.escape).join("|")})`)
  )
}

const show = ({ files }: Source, mistakes: string[]): ShownFile[] =>
  files.map(({ code, name = "" }) => ({
    code: splitAtMistakes(code.trimEnd(), mistakes),
    name: splitAtMistakes(name, mistakes),
  }))

const times = (count: number): string =>
  count === 1 ? "once" : `${count} times`

const miscounted = (wrong: Source, mistakes: string[]): string[] => {
  const marked = show(wrong, mistakes)
    .flatMap(({ code, name }) => [name, code])
    .flatMap((parts) => parts.filter((_, index) => index % 2 === 1))
  return [...new Set(mistakes)].flatMap((mistake) => {
    const listed = mistakes.filter((other) => other === mistake).length
    const found = marked.filter((other) => other === mistake).length
    return listed === found
      ? []
      : [
          `the mistake "${mistake}" must be in the wrong example ${times(listed)}, not ${times(found)}`,
        ]
  })
}

const readLone = async (id: string, path: string): Promise<Source> => {
  const file = `src/${id}${extname(path)}`
  return { files: [{ code: await readFile(path, "utf8"), file }], target: file }
}

const readFolder = async (
  id: string,
  path: string
): Promise<Source | undefined> => {
  const names = (await readdir(path)).toSorted()
  const files = await Promise.all(
    names.map(async (name) => ({
      code: await readFile(join(path, name), "utf8"),
      file: `src/${id}/${name}`,
      name,
    }))
  )
  const [first, second] = files
  return first && { files, target: second ? `src/${id}` : first.file }
}

const readFirst = async (
  id: string,
  stems: string[]
): Promise<Source | undefined> => {
  const path = stems
    .flatMap((stem) => [`${stem}.ts`, `${stem}.tsx`, stem])
    .find((candidate) => existsSync(candidate))
  if (path === undefined) {
    return
  }
  return stems.includes(path) ? readFolder(id, path) : readLone(id, path)
}

const readWrong = async (
  { data: { fixture }, id }: Page,
  own: string,
  fixtures: string
): Promise<Source | string> => {
  if (fixture !== undefined) {
    const path = join(fixtures, "src", id, fixture)
    return existsSync(path)
      ? readLone(id, path)
      : `its Fixture has no file ${fixture}`
  }
  const wrong = await readFirst(id, [
    join(own, "wrong"),
    join(fixtures, "src", id),
  ])
  return wrong ?? "this page has no wrong example"
}

const find = async (
  page: Page,
  fixtures: string
): Promise<{ found?: Found; problems: string[] }> => {
  const { id } = page
  const mistakes = [page.data.mistake ?? []].flat()
  const own = join(process.cwd(), "src/examples", id)
  const [wrong, right] = await Promise.all([
    readWrong(page, own, fixtures),
    readFirst(id, [join(own, "right"), join(fixtures, "src/fixed", id)]),
  ])
  const problems = [
    ...(typeof wrong === "string" ? [wrong] : miscounted(wrong, mistakes)),
    ...(right ? [] : ["this page has no right example"]),
  ].map((problem) => `${id}: ${problem}`)
  return typeof wrong !== "string" && right && problems.length === 0
    ? { found: { id, mistakes, right, wrong }, problems }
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
  Object.fromEntries(
    examples.flatMap(({ files }) => files.map(({ code, file }) => [file, code]))
  )

const isIn = ({ files }: Source, { file }: Finding): boolean =>
  files.some((source) => source.file === file)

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
      return [[toolchain, await repo.output(tool, wrong.target)] as const]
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
          (finding) => isIn(wrong, finding) && claimed.includes(finding.rule)
        )
        const rules = rejected[toolchain]
          .filter((finding) => isIn(right, finding))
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
            outputs: await outputsFor(example, wrongRepo),
            right: show(example.right, []),
            wrong: show(example.wrong, example.mistakes),
          },
        ] as const
    )
  )
}
