/** Toolchains that are built. Adding one makes every convention without an entry for it a type error. */
export const TOOLCHAINS = ["biome", "oxlint", "eslint"] as const

export type Toolchain = (typeof TOOLCHAINS)[number]

/** `true`, or the rule's options in that tool's own format. A list is several options in a row. */
export type RuleOptions =
  true | string | Record<string, unknown> | readonly unknown[]

/** A sentence for the repo's CODING_STANDARDS.md, under one of its headings. */
export type GapLine = { section: string; text: string }

export type Entry =
  /** One or several rules, under the tool's own names. */
  | {
      lint: Record<string, RuleOptions>
      notes?: string[]
      /** Off in JavaScript files, for rules that need types or type syntax. ESLint only. */
      typescriptOnly?: true
      /** A GritQL file in `src`, without `.grit`, for what the rules miss. Biome only. */
      plugin?: string
    }
  /** A fragment of the formatter's own config. */
  | { format: Record<string, unknown>; notes?: string[] }
  | { gap: string; line: GapLine }

export type Exemption = { files: string[]; layer?: "next" }

export type Convention = {
  title: string
  /** Only these files. Default: every file the tool checks. */
  files?: string[]
  /** Never these files. `layer: "next"` exempts them only in the Next config. */
  exempt?: Exemption[]
} & Record<Toolchain, Entry>

export type RuleList = Record<string, Convention>
