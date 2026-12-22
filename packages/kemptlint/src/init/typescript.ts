import type { Package } from "./repo.ts"

import { versionOf } from "./repo.ts"

/** What typescript-eslint needs from the root package.json, and what `init` can do about it. */
export type TypescriptPlan =
  | { kind: "fine" }
  | { kind: "add"; specs: string[] }
  | { kind: "alias"; version: string; specs: string[] }
  | { kind: "unknown"; spec: string }

/** Microsoft's aliases: linters import TypeScript 6, and `tsc` stays on 7. */
const ALIASES = [
  "typescript@npm:@typescript/typescript6@^6.0.2",
  "@typescript/native@npm:typescript@^7",
]

export const planTypescript = (root: string, main: Package): TypescriptPlan => {
  const version = versionOf(root, main, "typescript")
  if (version === undefined) {
    return { kind: "add", specs: ["typescript@~6.0.2"] }
  }
  const [, major, minor = "0"] =
    /^(?:npm:.+@)?[\^~>=v\s]*(\d+)(?:\.(\d+))?/.exec(version) ?? []
  if (major === undefined) {
    return { kind: "unknown", spec: version }
  }
  const isTooNew = Number(major) > 6 || (major === "6" && Number(minor) > 0)
  return isTooNew
    ? { kind: "alias", specs: ALIASES, version }
    : { kind: "fine" }
}
