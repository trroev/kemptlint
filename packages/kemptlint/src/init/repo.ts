import { execFileSync } from "node:child_process"
import {
  existsSync,
  globSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from "node:fs"
import { basename, dirname, join, relative } from "node:path"
import { parseDocument } from "yaml"

import { InitError } from "./init-error.ts"

export type Manifest = {
  type?: string
  packageManager?: string
  scripts?: Record<string, string>
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  workspaces?: string[] | { packages?: string[] }
  [key: string]: unknown
}

/** A folder with a package.json. `dir` is relative to the root, "" for the root itself. */
export type Package = { dir: string; manifest: Manifest }

const NEVER_SEARCHED = new Set([".git", "node_modules"])

const cantRead = (what: string, error: unknown): InitError => {
  const reason = error instanceof Error ? error.message : String(error)
  return new InitError(
    `Can't read ${what}: ${reason}\nFix it, then run init again. Nothing was changed.`,
    { cause: error }
  )
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const parseManifest = (text: string): Record<string, unknown> => {
  const manifest: unknown = JSON.parse(text.replace(/^\uFEFF/, ""))
  if (!isObject(manifest)) {
    throw new TypeError("it must be a JSON object.")
  }
  return manifest
}

const readManifest = (dir: string): Record<string, unknown> | undefined => {
  const path = join(dir, "package.json")
  if (!existsSync(path)) {
    return undefined
  }
  try {
    return parseManifest(readFileSync(path, "utf8"))
  } catch (error) {
    throw cantRead(path, error)
  }
}

const isPatternList = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.every((item) => typeof item === "string" && item !== "")

const parseSettings = (text: string) => {
  const document = parseDocument(text, { merge: true })
  const [problem] = [...document.errors, ...document.warnings]
  if (problem) {
    throw problem
  }
  const settings = document.toJS({ maxAliasCount: -1 }) ?? {}
  if (typeof settings !== "object" || Array.isArray(settings)) {
    throw new TypeError("it must be a map of settings, such as `packages`.")
  }
  return settings
}

const pnpmPatterns = (dir: string): string[] => {
  const path = join(dir, "pnpm-workspace.yaml")
  if (!existsSync(path)) {
    return []
  }
  try {
    const patterns: unknown =
      parseSettings(readFileSync(path, "utf8")).packages ?? []
    if (!isPatternList(patterns)) {
      throw new TypeError("`packages` must be a list of patterns.")
    }
    return patterns
  } catch (error) {
    throw cantRead(`the packages in ${path}`, error)
  }
}

const isString = (value: unknown): value is string => typeof value === "string"

const workspacePackages = (root: string, main = readManifest(root)) => {
  const workspaces = main?.workspaces
  const listed = isObject(workspaces) ? workspaces.packages : workspaces
  if (
    listed !== undefined &&
    (!Array.isArray(listed) || !listed.every(isString))
  ) {
    const field = isObject(workspaces) ? "workspaces.packages" : "workspaces"
    throw cantRead(
      join(root, "package.json"),
      `\`${field}\` must be a list of patterns.`
    )
  }
  const patterns = [...pnpmPatterns(root), ...(listed ?? [])]
  const excluded = patterns
    .filter((pattern) => pattern.startsWith("!"))
    .map((pattern) => pattern.slice(1))
  const included = patterns.filter((pattern) => !pattern.startsWith("!"))
  const dirsOf = (globs: string[]) =>
    globs.length === 0
      ? []
      : globSync(
          globs.map((glob) => join(glob, "package.json")),
          { cwd: root, exclude: (path) => NEVER_SEARCHED.has(path) }
        ).map(dirname)

  const out = new Set(dirsOf(excluded))
  return [...new Set(dirsOf(included))]
    .filter((dir) => dir !== "." && !out.has(dir))
    .sort()
    .flatMap((dir) => {
      const manifest = readManifest(join(root, dir))
      return manifest ? [{ dir, manifest }] : []
    })
}

/** The folder `init` should run in, when it isn't this one. */
export const rootAbove = (cwd: string): string | undefined => {
  const hasManifest = existsSync(join(cwd, "package.json"))
  let dir = cwd
  while (!existsSync(join(dir, ".git")) && dirname(dir) !== dir) {
    dir = dirname(dir)
    const isMember = workspacePackages(dir).some(
      (member) => member.dir === relative(dir, cwd)
    )
    if (isMember || (!hasManifest && existsSync(join(dir, "package.json")))) {
      return dir
    }
  }
  return undefined
}

export const packagesOf = (root: string): Package[] => {
  const main = readManifest(root) ?? {}
  if (main.packageManager !== undefined && !isString(main.packageManager)) {
    throw cantRead(
      join(root, "package.json"),
      "`packageManager` must be a string."
    )
  }
  const packages = [
    { dir: "", manifest: main },
    ...workspacePackages(root, main),
  ]
  for (const { dir, manifest } of packages) {
    const { scripts } = manifest
    if (
      scripts !== undefined &&
      (!isObject(scripts) || !Object.values(scripts).every(isString))
    ) {
      throw cantRead(
        join(root, dir, "package.json"),
        "`scripts` must be an object of strings."
      )
    }
  }
  return packages
}

const git = (root: string, ...args: string[]): string | undefined => {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 1e9,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch {
    return undefined
  }
}

const walk = (root: string, dir = ""): string[] =>
  readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      return NEVER_SEARCHED.has(entry.name) ? [] : walk(root, path)
    }
    return [path]
  })

export const filesOf = (root: string, packages: Package[]): string[] => {
  const known = git(root, "ls-files", "-z", "-co", "--exclude-standard")
  if (known === undefined) {
    return walk(root).sort()
  }
  const besideManifests = packages.flatMap(({ dir }) =>
    readdirSync(join(root, dir)).map((name) => join(dir, name))
  )
  return [
    ...new Set([...known.split("\0").filter(Boolean), ...besideManifests]),
  ]
    .filter(
      (path) =>
        !path.split("/").includes("node_modules") &&
        existsSync(join(root, path))
    )
    .sort()
}

const isRestorable = (dir: string, file: string): boolean =>
  git(dir, "ls-files", "--error-unmatch", "--", file) !== undefined &&
  git(dir, "status", "--porcelain", "--", file) === ""

export const notRestorable = (
  root: string,
  { deleted, edited }: { deleted: string[]; edited: string[] }
): string[] => [
  ...deleted.filter((file) => !isRestorable(root, file)),
  ...edited.filter((file) => {
    const target = realpathSync(join(root, file))
    return !isRestorable(dirname(target), basename(target))
  }),
]

export const committedScripts = (root: string): Record<string, unknown> => {
  const path = join(root, "package.json")
  if (!existsSync(path)) {
    return {}
  }
  const target = realpathSync(path)
  const text = git(dirname(target), "show", `HEAD:./${basename(target)}`)
  if (text === undefined) {
    return {}
  }
  try {
    const { scripts } = parseManifest(text)
    return isObject(scripts) ? scripts : {}
  } catch {
    return {}
  }
}

export const versionOf = (
  root: string,
  { dir, manifest }: Package,
  name: string
): string | undefined => {
  const listed =
    manifest.devDependencies?.[name] ?? manifest.dependencies?.[name]
  if (listed === undefined) {
    return undefined
  }
  const installed = readManifest(join(root, dir, "node_modules", name))
  return typeof installed?.version === "string" ? installed.version : listed
}
