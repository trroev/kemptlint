import type { InitFlags } from "./init/init.ts"

import { parseArgs } from "node:util"

import { InitError, init } from "./init/init.ts"
import { ownPackage } from "./own-package.ts"
import { TOOLCHAINS } from "./shape.ts"

const HELP = `Usage: kemptlint init [options]

Sets up lint and format conventions in this repo. With Biome, it also turns on the
Playwright and Turborepo rules if a package.json lists @playwright/test or turbo.

  --toolchain <name>  ${TOOLCHAINS.join(", ")}
  --next, --no-next   Add the Next rules, and allow default exports where Next needs them
                      (default: on if a package.json lists next)
  --no-tsconfig       Don't extend kemptlint/tsconfig
  --no-standards      Don't copy CODING_STANDARDS.md
  --no-install        Write the files, and print the install command
  --replace           Replace existing lint and format config without asking
  --typescript-6      Let ESLint install TypeScript 6 beside 7 without asking
  --yes               Accept the defaults, except for --replace and --typescript-6
  --version, --help
`

const parse = (args: string[]) =>
  parseArgs({
    allowNegative: true,
    allowPositionals: true,
    args,
    options: {
      help: { short: "h", type: "boolean" },
      install: { type: "boolean" },
      next: { type: "boolean" },
      replace: { type: "boolean" },
      standards: { type: "boolean" },
      toolchain: { type: "string" },
      tsconfig: { type: "boolean" },
      "typescript-6": { type: "boolean" },
      version: { short: "v", type: "boolean" },
      yes: { short: "y", type: "boolean" },
    },
  })

/** Runs the CLI and returns its exit code. */
export const main = async (args: string[]): Promise<number> => {
  let flags: InitFlags
  try {
    const { positionals, values } = parse(args)
    if (values.version) {
      process.stdout.write(`${ownPackage.version}\n`)
      return 0
    }
    if (values.help) {
      process.stdout.write(HELP)
      return 0
    }
    if (positionals.join(" ") !== "init") {
      process.stderr.write(HELP)
      return 1
    }
    flags = values
  } catch (error) {
    // parseArgs throws a TypeError for an unknown or malformed flag.
    if (error instanceof TypeError) {
      process.stderr.write(`${error.message}\n\n${HELP}`)
      return 1
    }
    throw error
  }

  try {
    await init(process.cwd(), flags)
    return 0
  } catch (error) {
    if (error instanceof InitError) {
      process.stderr.write(`\n${error.message}\n`)
      return 1
    }
    throw error
  }
}
