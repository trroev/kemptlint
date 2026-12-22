import type { Manifest } from "./repo.ts"

import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"
import { join } from "node:path"

const NAMES = ["npm", "pnpm", "yarn", "bun"] as const

type Name = (typeof NAMES)[number]

export type PackageManager = {
  add: (specs: string[]) => string[]
  remove: (names: string[], dir: string) => string[]
  run: (script: string) => string
}

const LOCKFILES: [string, Name][] = [
  ["pnpm-lock.yaml", "pnpm"],
  ["package-lock.json", "npm"],
  ["npm-shrinkwrap.json", "npm"],
  ["yarn.lock", "yarn"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
]

/** The `packageManager` field, then the lockfile, then whichever tool launched `init`. */
const nameOf = (root: string, manifest: Manifest): Name => {
  const launcher = process.env.npm_config_user_agent ?? ""
  const find = (text = "") =>
    NAMES.find((name) => name === text.split(/[@/]/)[0])
  return (
    find(manifest.packageManager) ??
    LOCKFILES.find(([file]) => existsSync(join(root, file)))?.[1] ??
    find(launcher) ??
    "npm"
  )
}

/** Yarn 1 won't add to a workspace root without `-W`, and later versions reject it. */
const yarnRootFlag = (root: string): string[] => {
  const { stdout } = spawnSync("yarn", ["--version"], {
    cwd: root,
    encoding: "utf8",
  })
  return stdout?.startsWith("1.") ? ["-W"] : []
}

export const packageManagerOf = (
  root: string,
  manifest: Manifest,
): PackageManager => {
  const name = nameOf(root, manifest)
  const run = (script: string) => `${name} run ${script}`
  switch (name) {
    case "npm":
      return {
        add: (specs) => ["npm", "install", "--save-dev", ...specs],
        remove: (names, dir) => [
          "npm",
          "uninstall",
          ...(dir ? ["--prefix", dir] : []),
          ...names,
        ],
        run,
      }
    case "pnpm": {
      const flag = existsSync(join(root, "pnpm-workspace.yaml")) ? ["-w"] : []
      return {
        add: (specs) => ["pnpm", "add", "-D", ...flag, ...specs],
        remove: (names, dir) =>
          dir
            ? ["pnpm", "--dir", dir, "remove", ...names]
            : ["pnpm", "remove", ...flag, ...names],
        run,
      }
    }
    case "yarn": {
      const flag = manifest.workspaces ? yarnRootFlag(root) : []
      return {
        add: (specs) => ["yarn", "add", "-D", ...flag, ...specs],
        remove: (names, dir) =>
          dir
            ? ["yarn", "--cwd", dir, "remove", ...names]
            : ["yarn", "remove", ...flag, ...names],
        run,
      }
    }
    case "bun":
      return {
        add: (specs) => ["bun", "add", "-d", ...specs],
        remove: (names, dir) => [
          "bun",
          "remove",
          ...(dir ? ["--cwd", dir] : []),
          ...names,
        ],
        run,
      }
    default:
      return name satisfies never
  }
}
