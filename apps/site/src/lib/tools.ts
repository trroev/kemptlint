import { execFile, spawn } from "node:child_process"
import { once } from "node:events"
import {
  mkdir,
  mkdtemp,
  open,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { dirname, join, relative } from "node:path"
import { stripVTControlCharacters } from "node:util"
import { z } from "astro/zod"

const COMMANDS = {
  biome: ["check", "--error-on-warnings"],
  eslint: ["--max-warnings=0"],
  oxfmt: ["--check"],
  oxlint: ["--deny-warnings"],
  prettier: ["--check"],
} as const satisfies Record<string, readonly string[]>

export type Tool = keyof typeof COMMANDS

const UNSHOWN_ARGS: Partial<Record<Tool, readonly string[]>> = {
  oxlint: ["--threads=1"],
}

export type Finding = { file: string; rule: string }

export type Output = { command: string; text: string }

type Printed = { hasFailed: boolean; printed: string }

export type ScratchRepo = AsyncDisposable & {
  dir: string
  findings: (tool: Tool) => Promise<Finding[]>
  output: (tool: Tool, file: string) => Promise<Output>
}

const CONFIGS = {
  "biome.json":
    '{ "extends": ["kemptlint/biome"], "linter": { "domains": { "next": "none" } } }\n',
  "eslint.config.js":
    'import kemptlint from "kemptlint/eslint"\n\nexport default [...kemptlint]\n',
  "oxfmt.config.ts": 'export { default } from "kemptlint/oxfmt"\n',
  "oxlint.config.ts":
    'import kemptlint from "kemptlint/oxlint"\n\nexport default {\n  extends: [kemptlint],\n  options: { typeAware: true },\n}\n',
  "package.json":
    '{ "type": "module", "dependencies": { "next": "*", "react": "*" } }\n',
  "prettier.config.js": 'export { default } from "kemptlint/prettier"\n',
  "tsconfig.json": JSON.stringify({
    compilerOptions: {
      jsx: "react-jsx",
      module: "preserve",
      noEmit: true,
      types: ["node"],
    },
    extends: "kemptlint/tsconfig",
    include: ["src"],
  }),
}

const { resolve } = createRequire(join(process.cwd(), "package.json"))

export const packageDir = (name: string): Promise<string> =>
  realpath(dirname(resolve(`${name}/package.json`)))

const biomeReport = z.object({
  diagnostics: z.array(
    z.object({
      category: z.string(),
      location: z.object({ path: z.string() }),
      severity: z.string(),
    })
  ),
})

const oxlintReport = z.object({
  diagnostics: z.array(
    z.object({
      code: z.string().optional(),
      filename: z.string(),
      message: z.string(),
    })
  ),
})

const eslintReport = z.array(
  z.looseObject({
    errorCount: z.number(),
    filePath: z.string(),
    messages: z.array(
      z.looseObject({ message: z.string(), ruleId: z.string().nullable() })
    ),
  })
)

type EslintPackage = {
  ESLint: new (options: {
    cwd: string
  }) => {
    loadFormatter: (name: string) => Promise<{
      format: (
        results: z.infer<typeof eslintReport>
      ) => Promise<string> | string
    }>
  }
}

const OXLINT_PLUGINS: Record<string, string> = {
  next: "nextjs",
  "react-hooks": "react",
}

const oxlintRule = (code: string): string => {
  const [, plugin = "", rule = ""] = /^(.+)\((.+)\)$/.exec(code) ?? []
  return `${OXLINT_PLUGINS[plugin] ?? plugin}/${rule}`
}

const unformatted = (report: string): Finding[] =>
  report
    .split("\n")
    .filter(Boolean)
    .map((file) => ({ file, rule: "format" }))

const REPORTS: Record<
  Tool,
  { args: string[]; read: (report: string, repo: string) => Finding[] }
> = {
  biome: {
    args: ["check", "--reporter=json", "--max-diagnostics=none"],
    read: (report) =>
      biomeReport
        .parse(JSON.parse(report))
        .diagnostics.filter(({ severity }) =>
          ["error", "fatal", "warning"].includes(severity)
        )
        .map(({ category, location }) => ({
          file: location.path,
          rule: category.replace(/^lint\//, ""),
        })),
  },
  eslint: {
    args: ["--format=json"],
    read: (report, repo) =>
      eslintReport.parse(JSON.parse(report)).flatMap(({ filePath, messages }) =>
        messages.map(({ message, ruleId }) => ({
          file: relative(repo, filePath),
          rule: ruleId ?? message,
        }))
      ),
  },
  oxfmt: { args: ["--list-different"], read: unformatted },
  oxlint: {
    args: ["--format=json"],
    read: (report) =>
      oxlintReport
        .parse(JSON.parse(report))
        .diagnostics.map(({ code, filename, message }) => ({
          file: filename,
          rule: code ? oxlintRule(code) : message,
        })),
  },
  prettier: { args: ["--list-different"], read: unformatted },
}

const DURATION = String.raw`[\d.]+ ?[mµn]?s`

const tidy = (text: string, repo: string): string =>
  stripVTControlCharacters(text)
    .replaceAll(`${repo}/`, "")
    .replace(new RegExp(`^(Checked .+?) in ${DURATION}\\.`, "gm"), "$1.")
    .replace(/^Finished in .*\n?/gm, "")
    .replace(new RegExp(` \\(${DURATION}\\)$`, "gm"), "")
    .replace(/[^\S\n]+$/gm, "")
    .replace(/^\n+|\n+$/g, "")

export const scratchRepo = async (
  sources: Record<string, string>
): Promise<ScratchRepo> => {
  const [kemptlint, fixtures] = await Promise.all(
    ["kemptlint", "fixtures"].map(packageDir)
  )
  if (!(kemptlint && fixtures)) {
    throw new Error("kemptlint and its fixtures aren't installed")
  }
  const repo = await realpath(
    await mkdtemp(join(tmpdir(), "kemptlint-examples-"))
  )
  await using cleanup = new AsyncDisposableStack()
  cleanup.defer(() => rm(repo, { force: true, recursive: true }))

  const env = {
    FORCE_COLOR: "1",
    HOME: process.env.HOME,
    LANG: "en_US.UTF-8",
    OXLINT_TSGOLINT_PATH: join(
      kemptlint,
      "node_modules/oxlint-tsgolint/bin/tsgolint.js"
    ),
    PATH: process.env.PATH,
  }
  const binary = (tool: Tool) => join(kemptlint, "node_modules/.bin", tool)

  await mkdir(join(repo, "src"))
  await mkdir(join(repo, "node_modules/@types"), { recursive: true })
  const links = {
    kemptlint,
    ...Object.fromEntries(
      ["eslint", "typescript-eslint"].map((name) => [
        name,
        join(kemptlint, "node_modules", name),
      ])
    ),
    ...Object.fromEntries(
      ["@types/node", "@types/react", "next", "react"].map((name) => [
        name,
        join(fixtures, "node_modules", name),
      ])
    ),
  }
  await Promise.all([
    ...Object.entries(links).map(([name, target]) =>
      symlink(target, join(repo, "node_modules", name))
    ),
    ...Object.entries({ ...CONFIGS, ...sources }).map(async ([file, text]) => {
      await mkdir(dirname(join(repo, file)), { recursive: true })
      await writeFile(join(repo, file), text)
    }),
  ])

  const runReport = (tool: Tool): Promise<string> =>
    new Promise((done, fail) => {
      execFile(
        binary(tool),
        [...REPORTS[tool].args, "src"],
        { cwd: repo, env, maxBuffer: 1e8 },
        (error, stdout, stderr) => {
          if (error && (error.code !== 1 || stdout === "")) {
            fail(new Error(`${tool} can't check the examples:\n${stderr}`))
          } else {
            done(stdout)
          }
        }
      )
    })

  let eslintRun: Promise<string> | undefined
  const reportOf = (tool: Tool): Promise<string> => {
    if (tool !== "eslint") {
      return runReport(tool)
    }
    eslintRun ??= runReport(tool)
    return eslintRun
  }

  const printEslint = async (target: string): Promise<Printed> => {
    const path = join(repo, target)
    const results = eslintReport
      .parse(JSON.parse(await reportOf("eslint")))
      .filter(
        ({ filePath }) => filePath === path || filePath.startsWith(`${path}/`)
      )
    const { ESLint }: EslintPackage = createRequire(
      join(kemptlint, "package.json")
    )("eslint")
    const formatter = await new ESLint({ cwd: repo }).loadFormatter("stylish")
    return {
      hasFailed: results.some(({ errorCount }) => errorCount > 0),
      printed: await formatter.format(results),
    }
  }

  const print = async (tool: Tool, target: string): Promise<Printed> => {
    const path = join(repo, `${tool}-${target.replaceAll("/", "-")}.log`)
    await using log = await open(path, "a")
    const running = spawn(
      binary(tool),
      [...(UNSHOWN_ARGS[tool] ?? []), ...COMMANDS[tool], target],
      {
        cwd: repo,
        env,
        stdio: ["ignore", log.fd, log.fd],
      }
    )
    const [code]: unknown[] = await once(running, "close")
    return { hasFailed: code === 1, printed: await readFile(path, "utf8") }
  }

  const owned = cleanup.move()
  return {
    [Symbol.asyncDispose]: () => owned.disposeAsync(),
    dir: repo,
    findings: async (tool) => {
      const findings = REPORTS[tool].read(await reportOf(tool), repo)
      const stray = findings.find(({ file }) => !(file in sources))
      if (stray) {
        throw new Error(`${tool} can't check the examples: ${stray.rule}`)
      }
      return findings
    },
    output: async (tool, file) => {
      const { hasFailed, printed } = await (tool === "eslint"
        ? printEslint(file)
        : print(tool, file))
      const text = tidy(printed, repo)
      if (!hasFailed) {
        throw new Error(`${tool} didn't report a problem in ${file}:\n${text}`)
      }
      return { command: [tool, ...COMMANDS[tool], file].join(" "), text }
    },
  }
}
