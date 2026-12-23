import { execFileSync } from "node:child_process"
import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join } from "node:path"

import { conventions } from "../src/conventions.ts"
import { biomeConfigs, eslintParts, oxlintConfigs } from "../src/generate.ts"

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

const src = join(root, "src")
for (const file of readdirSync(src).filter((f) => f.endsWith(".grit"))) {
  copyFileSync(join(src, file), join(dist, file))
}

const OXFMT_TYPE = `Omit<OxfmtConfig, "sortImports"> & {
  sortImports: SortImports & Required<Pick<SortImports, "customGroups" | "groups">>
}

type SortImports = Extract<OxfmtConfig["sortImports"], object>`
const oxlint = oxlintConfigs(conventions)
for (const [name, config, type, from, exact = type] of [
  ["oxlint", oxlint.base, "OxlintConfig", "oxlint"],
  ["oxlint-next", oxlint.next, "OxlintConfig", "oxlint"],
  // `sortImports` may be a boolean in general, but here a repo can extend its groups.
  ["oxfmt", oxlint.format, "OxfmtConfig", "oxfmt", OXFMT_TYPE],
  ["prettier", eslintParts(conventions).format, "Config", "prettier"],
] as const) {
  writeFileSync(
    join(dist, `${name}.js`),
    `export default ${JSON.stringify(config, null, 2)}\n`,
  )
  writeFileSync(
    join(dist, `${name}.d.ts`),
    `import type { ${type} } from "${from}"\n\ndeclare const config: ${exact}\nexport default config\n`,
  )
}

execFileSync("pnpm", ["exec", "tsc", "-p", "tsconfig.build.json"], {
  cwd: root,
  stdio: "inherit",
})

// Written by hand, because the inferred types would name every plugin's own.
for (const name of ["base", "next", "imports"]) {
  writeFileSync(
    join(dist, "eslint", `${name}.d.ts`),
    'import type { Linter } from "eslint"\n\ndeclare const config: Linter.Config[]\nexport default config\n',
  )
}
