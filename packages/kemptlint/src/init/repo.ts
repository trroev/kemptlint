import { execFileSync } from "node:child_process"
import { existsSync, globSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"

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

const readManifest = (dir: string): Manifest | undefined => {
  const path = join(dir, "package.json")
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : undefined
}

/** The `packages` list of a pnpm-workspace.yaml, in block or inline form. */
const pnpmPatterns = (dir: string): string[] => {
  const path = join(dir, "pnpm-workspace.yaml")
  if (!existsSync(path)) {
    return []
  }
  const unquote = (text: string) =>
    text
      .replace(/\s+#.*$/, "")
      .trim()
      .replace(/^(['"])(.*)\1$/, "$2")
  const yaml = readFileSync(path, "utf8")
  const [, inline] = /^packages:[ \t]*\[([^\]]*)\]/m.exec(yaml) ?? []
  if (inline !== undefined) {
    return inline.split(",").map(unquote).filter(Boolean)
  }
  const [, block = ""] =
    /^packages:[ \t]*(?:#.*)?\r?\n((?:[ \t]*(?:-.*|#.*)?(?:\r?\n|$))*)/m.exec(
      yaml,
    ) ?? []
  return [...block.matchAll(/^[ \t]*-[ \t]+(.+)$/gm)].map(([, item = ""]) =>
    unquote(item),
  )
}

/** The packages a workspace root lists, without the root. */
const workspacePackages = (root: string): Package[] => {
  const { workspaces = [] } = readManifest(root) ?? {}
  const patterns = [
    ...pnpmPatterns(root),
    ...(Array.isArray(workspaces) ? workspaces : (workspaces.packages ?? [])),
  ]
  const excluded = patterns
    .filter((pattern) => pattern.startsWith("!"))
    .map((pattern) => pattern.slice(1))
  const included = patterns.filter((pattern) => !pattern.startsWith("!"))
  const dirsOf = (globs: string[]) =>
    globs.length === 0
      ? []
      : globSync(
          globs.map((glob) => join(glob, "package.json")),
          { cwd: root, exclude: (path) => NEVER_SEARCHED.has(path) },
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
      (member) => member.dir === relative(dir, cwd),
    )
    if (isMember || (!hasManifest && existsSync(join(dir, "package.json")))) {
      return dir
    }
  }
  return undefined
}

/** The root package first, then the workspace's packages. */
export const packagesOf = (root: string): Package[] => [
  { dir: "", manifest: readManifest(root) ?? {} },
  ...workspacePackages(root),
]

const git = (root: string, ...args: string[]): string | undefined => {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 1e9,
      stdio: ["ignore", "pipe", "ignore"],
    })
  } catch {
    // Not a git repo, or no git.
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

/** Files a config could be in: what git doesn't ignore, plus every package's own folder. */
export const filesOf = (root: string, packages: Package[]): string[] => {
  const known = git(root, "ls-files", "-z", "-co", "--exclude-standard")
  if (known === undefined) {
    return walk(root).sort()
  }
  const besideManifests = packages.flatMap(({ dir }) =>
    readdirSync(join(root, dir)).map((name) => join(dir, name)),
  )
  return (
    [...new Set([...known.split("\0").filter(Boolean), ...besideManifests])]
      // Without a .gitignore, git lists node_modules too.
      .filter(
        (path) =>
          !path.split("/").includes("node_modules") &&
          existsSync(join(root, path)),
      )
      .sort()
  )
}

/** The files git has no committed, unmodified copy of. */
export const notRestorable = (root: string, files: string[]): string[] =>
  files.filter((file) => {
    const tracked = git(root, "ls-files", "--error-unmatch", "--", file)
    const status = git(root, "status", "--porcelain", "--", file)
    return tracked === undefined || status !== ""
  })

/** The installed version of a package, or the one a package.json asks for. */
export const versionOf = (
  root: string,
  { dir, manifest }: Package,
  name: string,
): string | undefined => {
  const listed =
    manifest.devDependencies?.[name] ?? manifest.dependencies?.[name]
  if (listed === undefined) {
    return undefined
  }
  const installed = readManifest(join(root, dir, "node_modules", name))
  return typeof installed?.version === "string" ? installed.version : listed
}
