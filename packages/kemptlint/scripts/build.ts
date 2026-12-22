import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { conventions } from "../src/conventions.ts"
import { biomeConfigs } from "../src/generate.ts"

const root = join(import.meta.dirname, "..")
const dist = join(root, "dist")

rmSync(dist, { force: true, recursive: true })
mkdirSync(dist)

const { base, next } = biomeConfigs(conventions)
writeFileSync(join(dist, "biome.json"), `${JSON.stringify(base, null, 2)}\n`)
writeFileSync(
  join(dist, "biome-next.json"),
  `${JSON.stringify(next, null, 2)}\n`,
)

execFileSync("pnpm", ["exec", "tsc", "-p", "tsconfig.build.json"], {
  cwd: root,
  stdio: "inherit",
})
