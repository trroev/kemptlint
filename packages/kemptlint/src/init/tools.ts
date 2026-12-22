import { basename } from "node:path"

export type Tool = "biome" | "eslint" | "oxfmt" | "oxlint" | "prettier"

type ToolTraits = {
  /** Matches the file name of a config or ignore file. */
  config: RegExp
  /** Keys in package.json that hold its config. */
  manifestKeys: string[]
  /** Commands that run it. */
  commands: string[]
  /** Matches the packages only it needs. */
  packages: RegExp
}

const TOOLS: Record<Tool, ToolTraits> = {
  biome: {
    commands: ["biome", "ultracite"],
    config: /^\.?biome\.jsonc?$/,
    manifestKeys: [],
    packages: /^(@biomejs\/biome|ultracite)$/,
  },
  eslint: {
    commands: ["eslint", "eslint_d"],
    config:
      /^(eslint\.config\.[cm]?[jt]s|\.eslintrc(\.([cm]?js|ya?ml|json))?|\.eslintignore)$/,
    manifestKeys: ["eslintConfig", "eslintIgnore"],
    packages: /eslint/,
  },
  oxfmt: {
    commands: ["oxfmt"],
    config: /^(\.oxfmtrc\.jsonc?|oxfmt\.config\.[cm]?[jt]s)$/,
    manifestKeys: [],
    packages: /^oxfmt$/,
  },
  oxlint: {
    commands: ["oxlint"],
    config: /^(\.oxlintrc\.jsonc?|oxlint\.config\.[cm]?[jt]s)$/,
    manifestKeys: [],
    packages: /^oxlint/,
  },
  prettier: {
    commands: ["prettier"],
    config:
      /^(\.prettierrc(\.([cm]?[jt]s|json5?|ya?ml|toml))?|prettier\.config\.[cm]?[jt]s|\.prettierignore)$/,
    manifestKeys: ["prettier"],
    packages: /prettier/,
  },
}

const NAMES = [
  "biome",
  "eslint",
  "oxfmt",
  "oxlint",
  "prettier",
] as const satisfies Tool[]

const entries = NAMES.map((name) => [name, TOOLS[name]] as const)

export const toolOfConfig = (path: string): Tool | undefined =>
  entries.find(([, { config }]) => config.test(basename(path)))?.[0]

export const toolOfManifestKey = (key: string): Tool | undefined =>
  entries.find(([, { manifestKeys }]) => manifestKeys.includes(key))?.[0]

export const isPackageOf = (name: string, tools: Tool[]): boolean =>
  tools.some((tool) => TOOLS[tool].packages.test(name))

/** Whether the text mentions one of these tools' commands anywhere. */
export const mentions = (text: string, tools: Tool[]): boolean =>
  tools
    .flatMap((tool) => TOOLS[tool].commands)
    .some((command) =>
      new RegExp(`(^|[^\\w@/-])${command}($|[^\\w-])`).test(text),
    )

/** Whether a script runs these tools and nothing else, so replacing it loses nothing. */
export const runsOnly = (script: string, tools: Tool[]): boolean => {
  const commands = new Set(tools.flatMap((tool) => TOOLS[tool].commands))
  return script.split(/&&|\|\||[;|&]/).every((part) => {
    const [command = ""] = part
      .trim()
      .replace(/^((\w+=\S*|npx|bunx|pnpm exec|yarn exec|yarn run) +)*/, "")
      .split(/\s+/)
    return commands.has(command)
  })
}
