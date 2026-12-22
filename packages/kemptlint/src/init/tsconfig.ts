import type { Package } from "./repo.ts"

import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { basename, dirname, join, resolve } from "node:path"

import { packageDir } from "../own-package.ts"
import { readJsonc } from "./json-file.ts"
import { versionOf } from "./repo.ts"
import { isOlderThan } from "./versions.ts"

type CompilerOptions = Record<string, unknown>

type Tsconfig = {
  extends?: string | string[]
  files?: string[]
  references?: unknown[]
  compilerOptions?: CompilerOptions
}

/** What `init` can do with the repo's tsconfig. */
export type TsconfigPlan =
  | { kind: "present" }
  | { kind: "edit"; file: string; overrides: string[] }
  | { kind: "print"; reason: string }
  | { kind: "skip"; reason: string }

export const SHARED_TSCONFIG = "kemptlint/tsconfig"
const MINIMUM_TYPESCRIPT = [5, 8] as const

const STRICT_FAMILY = [
  "alwaysStrict",
  "noImplicitAny",
  "noImplicitThis",
  "strictBindCallApply",
  "strictBuiltinIteratorReturn",
  "strictFunctionTypes",
  "strictNullChecks",
  "strictPropertyInitialization",
  "useUnknownInCatchVariables",
]

const listOf = (value: string | string[] | undefined): string[] =>
  typeof value === "string" ? [value] : (value ?? [])

const read = (path: string): Tsconfig =>
  // An empty tsconfig is valid, and parses to undefined.
  readJsonc(path) ?? {}

const resolveExtends = (from: string, target: string): string | undefined => {
  if (/^\.{0,2}\//.test(target)) {
    const path = resolve(dirname(from), target)
    return [path, `${path}.json`].find((file) => existsSync(file))
  }
  const require = createRequire(from)
  for (const id of [target, `${target}.json`, `${target}/tsconfig.json`]) {
    try {
      return require.resolve(id)
    } catch {
      // Try the next form. A base that isn't installed can't be read.
    }
  }
  return undefined
}

/** An option's value after `extends`, where the file's own options win, then the last base. */
const effective = (
  file: string,
  option: string,
  seen: string[] = [],
): unknown => {
  const config = read(file)
  const own = config.compilerOptions?.[option]
  if (own !== undefined) {
    return own
  }
  return listOf(config.extends)
    .toReversed()
    .map((target) => resolveExtends(file, target))
    .filter((base) => base !== undefined && !seen.includes(base))
    .map((base) => effective(base ?? "", option, [...seen, file]))
    .find((value) => value !== undefined)
}

/** `verbatimModuleSyntax` rejects ordinary `export` in files compiled to CommonJS. */
const isCommonJs = (
  file: string,
  packages: Package[],
  typescript: string | undefined,
): boolean => {
  const module = effective(file, "module")
  if (typeof module === "string") {
    if (/^node/i.test(module)) {
      // Node's modes follow the `type` of the package each file is in.
      const [root, ...members] = packages
      return (members.length > 0 ? members : [root]).some(
        (member) => member?.manifest.type !== "module",
      )
    }
    return /^commonjs$/i.test(module)
  }
  // Without `module`, TypeScript 5 emits CommonJS for its default target.
  return (
    typescript !== undefined &&
    isOlderThan(typescript, [6, 0]) &&
    /^es[35]$/i.test(String(effective(file, "target") ?? "es5"))
  )
}

export const planTsconfig = (
  root: string,
  packages: Package[],
): TsconfigPlan => {
  const name = ["tsconfig.base.json", "tsconfig.json"].find((candidate) =>
    existsSync(join(root, candidate)),
  )
  if (name === undefined) {
    return { kind: "print", reason: "There is no tsconfig.json at the root." }
  }

  const file = join(root, name)
  const config = read(file)
  if (listOf(config.extends).includes(SHARED_TSCONFIG)) {
    return { kind: "present" }
  }

  const versions = packages.flatMap(
    (member) => versionOf(root, member, "typescript") ?? [],
  )
  const old = versions.find(
    (version) =>
      /\d+\.\d+/.test(version) && isOlderThan(version, MINIMUM_TYPESCRIPT),
  )
  if (old !== undefined) {
    return {
      kind: "skip",
      reason: `It needs TypeScript ${MINIMUM_TYPESCRIPT.join(".")} or newer, and this repo has ${old}.`,
    }
  }
  if (
    config.references &&
    (config.files?.length === 0 || !config.compilerOptions)
  ) {
    return { kind: "print", reason: `${name} only holds references.` }
  }
  if (isCommonJs(file, packages, versions[0])) {
    return {
      kind: "skip",
      reason: "`verbatimModuleSyntax` doesn't work in a CommonJS package.",
    }
  }

  const flags = Object.keys(
    JSON.parse(readFileSync(join(packageDir, "tsconfig.strict.json"), "utf8"))
      .compilerOptions,
  )
  return {
    file: name,
    kind: "edit",
    overrides: [...flags, ...STRICT_FAMILY].filter(
      (flag) => config.compilerOptions?.[flag] === false,
    ),
  }
}

const MODULE_FIX = 'use "esnext" with a bundler, or "nodenext"'
const REMOVE_FIX = "remove it"

/** Options TypeScript 7 rejects: the values it rejects, and what to do instead. */
const REMOVED_OPTIONS: Record<string, { rejects: RegExp; fix: string }> = {
  allowSyntheticDefaultImports: { fix: REMOVE_FIX, rejects: /^false$/ },
  alwaysStrict: { fix: REMOVE_FIX, rejects: /^false$/ },
  baseUrl: {
    fix: "remove it, and write `paths` relative to the tsconfig",
    rejects: /./,
  },
  downlevelIteration: { fix: REMOVE_FIX, rejects: /./ },
  esModuleInterop: { fix: REMOVE_FIX, rejects: /^false$/ },
  module: { fix: MODULE_FIX, rejects: /^(amd|none|system|umd)$/i },
  moduleResolution: {
    fix: 'use "bundler" or "nodenext"',
    rejects: /^(classic|node|node10)$/i,
  },
  outFile: { fix: "remove it, and use a bundler", rejects: /./ },
  target: { fix: 'use "es2015" or newer', rejects: /^es[35]$/i },
}

/** Options in the repo's own tsconfigs that stop type-aware linting, each with its fix. */
export const removedOptions = (root: string, files: string[]): string[] =>
  tsconfigsIn(files).flatMap((file) => {
    const options = read(join(root, file)).compilerOptions ?? {}
    return Object.entries(REMOVED_OPTIONS)
      .filter(
        ([name, { rejects }]) =>
          options[name] !== undefined && rejects.test(String(options[name])),
      )
      .map(
        ([name, { fix }]) =>
          `Lint fails until you fix ${name} (${JSON.stringify(options[name])}) in ${file}, because TypeScript 7 removed it: ${fix}.`,
      )
  })

const tsconfigsIn = (files: string[]): string[] =>
  files.filter((file) => /^tsconfig(\..+)?\.json$/.test(basename(file)))

/** typescript-eslint fails on a TypeScript file that no tsconfig includes. */
export const missingTsconfig = (files: string[]): string[] =>
  tsconfigsIn(files).length > 0
    ? []
    : [
        "Lint fails on TypeScript files until a tsconfig.json includes them, and there is none.",
      ]

/** `es2026` in the repo's own tsconfigs. TypeScript 6 doesn't know it, so no file can be linted. */
export const newOptions = (root: string, files: string[]): string[] =>
  tsconfigsIn(files).flatMap((file) => {
    const { lib, target } = read(join(root, file)).compilerOptions ?? {}
    return Object.entries({ lib, target })
      .filter(([, value]) =>
        [value].flat().some((item) => /^es2026(\.|$)/i.test(String(item))),
      )
      .map(
        ([name]) =>
          `Lint fails on every file until you change es2026 in ${name} in ${file}, because ESLint runs on TypeScript 6: use "es2025" or "esnext".`,
      )
  })
