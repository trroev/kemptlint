import type { GapLine, RuleList, Toolchain } from "../shape.ts"

import { readFileSync } from "node:fs"
import { join } from "node:path"

import { conventions } from "../conventions.ts"
import { packageDir } from "../own-package.ts"
import { TOOLCHAINS } from "../shape.ts"

const list: RuleList = conventions

const gapLinesOf = (toolchain: Toolchain): GapLine[] =>
  Object.values(list).flatMap((convention) => {
    const entry = convention[toolchain]
    return "gap" in entry ? [entry.line] : []
  })

/** The template, with each gap line at the end of its section. */
export const standardsFor = (toolchain: Toolchain): string =>
  gapLinesOf(toolchain).reduce(
    (text, { section, text: line }) => {
      const start = text.indexOf(`## ${section}\n`)
      if (start === -1) {
        throw new Error(`The standards template has no "${section}" section`)
      }
      const next = text.indexOf("\n\n## ", start)
      const end = next === -1 ? text.trimEnd().length : next
      return `${text.slice(0, end)}\n- ${line}${text.slice(end)}`
    },
    readFileSync(join(packageDir, "CODING_STANDARDS.md"), "utf8"),
  )

/** Gap lines an existing file lacks for this toolchain, and ones left from another. */
export const gapLineChanges = (
  toolchain: Toolchain,
  existing: string,
): { add: string[]; remove: string[] } => {
  const own = gapLinesOf(toolchain).map(({ text }) => text)
  const others = TOOLCHAINS.flatMap((other) =>
    gapLinesOf(other).map(({ text }) => text),
  )
  return {
    add: own.filter((line) => !existing.includes(line)),
    remove: [...new Set(others)].filter(
      (line) => !own.includes(line) && existing.includes(line),
    ),
  }
}
