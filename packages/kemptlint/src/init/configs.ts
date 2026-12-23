import type { Manifest } from "./repo.ts"
import type { Tool } from "./tools.ts"

import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"

import { readJsonc } from "./json-file.ts"

type ConfigOptions = {
  hasNext: boolean
  /** Biome's library rule groups to turn on. */
  domains: string[]
}

/** What a config that already points at kemptlint has. */
export type ConfigState = ConfigOptions

/** A small config file that points at kemptlint. */
export type ConfigFile = {
  tool: Tool
  file: (manifest: Manifest) => string
  text: (root: string, options: ConfigOptions) => string
  /** Undefined if the file doesn't point at kemptlint. */
  read: (path: string) => ConfigState | undefined
  /** How to add the Next rules to an existing one. */
  nextAdvice?: (file: string) => string
}

export const biomeConfig: ConfigFile = {
  file: () => "biome.json",
  nextAdvice: (file) =>
    `For the Next rules and exemptions, add "kemptlint/biome/next" to extends in ${file}, after "kemptlint/biome".`,
  read: (path) => {
    const parsed:
      | {
          extends?: string | string[]
          linter?: { domains?: Record<string, unknown> }
        }
      | undefined = readJsonc(path)
    const extended = [parsed?.extends ?? []].flat()
    return extended.includes("kemptlint/biome")
      ? {
          domains: Object.keys(parsed?.linter?.domains ?? {}),
          hasNext: extended.includes("kemptlint/biome/next"),
        }
      : undefined
  },
  text: (root, { domains, hasNext }) =>
    `${JSON.stringify(
      {
        $schema: "./node_modules/@biomejs/biome/configuration_schema.json",
        // Biome fails when it's told to read an ignore file that isn't there.
        ...(existsSync(join(root, ".gitignore")) && {
          vcs: { clientKind: "git", enabled: true, useIgnoreFile: true },
        }),
        extends: "EXTENDS",
        ...(domains.length > 0 && {
          linter: {
            domains: Object.fromEntries(
              domains.map((domain) => [domain, "recommended"]),
            ),
          },
        }),
      },
      null,
      2,
    ).replace(
      '"EXTENDS"',
      hasNext
        ? '["kemptlint/biome", "kemptlint/biome/next"]'
        : '["kemptlint/biome"]',
    )}\n`,
  tool: "biome",
}

/**
 * Node only reads a `.ts` file as a module in a package that says it is. In a CommonJS
 * package `import` fails, and with no type Node guesses, and warns on every run.
 */
const typescriptFile = (name: string, { type }: Manifest): string =>
  `${name}.${type === "module" ? "ts" : "mts"}`

const importsFrom = (path: string, specifier: string): boolean =>
  new RegExp(`from\\s+["']${specifier}["']`).test(readFileSync(path, "utf8"))

/** `extends` doesn't carry `ignorePatterns` over, and `typeAware` is documented as root-only. */
export const oxlintConfig: ConfigFile = {
  file: (manifest) => typescriptFile("oxlint.config", manifest),
  nextAdvice: (file) =>
    `For the Next rules and exemptions, add this to ${file}, and put next after kemptlint in extends: import next from "kemptlint/oxlint/next"`,
  read: (path) =>
    importsFrom(path, "kemptlint/oxlint")
      ? {
          domains: [],
          hasNext: importsFrom(path, "kemptlint/oxlint/next"),
        }
      : undefined,
  text: (_, { hasNext }) => `import kemptlint from "kemptlint/oxlint"
${hasNext ? 'import next from "kemptlint/oxlint/next"\n' : ""}
export default {
  extends: [${hasNext ? "kemptlint, next" : "kemptlint"}],
  ignorePatterns: ["**/node_modules"],
  options: { typeAware: true },
}
`,
  tool: "oxlint",
}

export const oxfmtConfig: ConfigFile = {
  file: (manifest) => typescriptFile("oxfmt.config", manifest),
  read: (path) =>
    importsFrom(path, "kemptlint/oxfmt")
      ? { domains: [], hasNext: false }
      : undefined,
  text: () => 'export { default } from "kemptlint/oxfmt"\n',
  tool: "oxfmt",
}

/** Node only reads a `.js` file as a module in a package that says it is. */
const moduleFile = (name: string, { type }: Manifest): string =>
  `${name}.${type === "module" ? "js" : "mjs"}`

export const eslintConfig: ConfigFile = {
  file: (manifest) => moduleFile("eslint.config", manifest),
  nextAdvice: (file) =>
    `For the Next rules and exemptions, add this to ${file}, and put ...next after ...kemptlint: import next from "kemptlint/eslint/next"`,
  read: (path) =>
    importsFrom(path, "kemptlint/eslint")
      ? {
          domains: [],
          hasNext: importsFrom(path, "kemptlint/eslint/next"),
        }
      : undefined,
  text: (root, { hasNext }) => {
    // ESLint doesn't read it by itself, and fails when it's told to and it isn't there.
    const hasIgnoreFile = existsSync(join(root, ".gitignore"))
    const entries = [
      ...(hasIgnoreFile
        ? // biome-ignore lint/suspicious/noTemplateCurlyInString: it's for the file
          ["includeIgnoreFile(`${import.meta.dirname}/.gitignore`)"]
        : []),
      "...kemptlint",
      ...(hasNext ? ["...next"] : []),
    ]
    const list = hasIgnoreFile
      ? `[\n${entries.map((entry) => `  ${entry},\n`).join("")}]`
      : `[${entries.join(", ")}]`
    return `${hasIgnoreFile ? 'import { includeIgnoreFile } from "eslint/config"\n' : ""}import kemptlint from "kemptlint/eslint"
${hasNext ? 'import next from "kemptlint/eslint/next"\n' : ""}
export default ${list}
`
  },
  tool: "eslint",
}

export const prettierConfig: ConfigFile = {
  file: (manifest) => moduleFile("prettier.config", manifest),
  read: (path) =>
    importsFrom(path, "kemptlint/prettier")
      ? { domains: [], hasNext: false }
      : undefined,
  text: () => 'export { default } from "kemptlint/prettier"\n',
  tool: "prettier",
}
