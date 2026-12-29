export const TOOLCHAINS = ["biome", "oxlint", "eslint"] as const

export type Toolchain = (typeof TOOLCHAINS)[number]

/** `true`, or the rule's options in that tool's own format. A list is several options in a row. */
export type RuleOptions =
  true | string | Record<string, unknown> | readonly unknown[]

export type GapLine = { section: string; text: string }

export type Entry =
  | {
      lint: Record<string, RuleOptions>
      notes?: string[]
      /** Off in JavaScript files, for rules that need types or type syntax. ESLint only. */
      typescriptOnly?: true
      /** A GritQL file in `src`, without `.grit`, for what the rules miss. Biome only. */
      plugin?: string
    }
  | { format: Record<string, unknown>; notes?: string[] }
  | { gap: string; line: GapLine }

export type Exemption = { files: string[]; layer?: "next" }

export const SECTIONS = [
  "Types",
  "Modules and files",
  "Functions and logging",
  "Formatting",
  "Async",
  "Errors",
  "Dead or wrong code",
  "Scope",
  "Dependencies",
  "React and Next",
  "Accessibility and security",
  "Readability",
] as const

export type Section = (typeof SECTIONS)[number]

export type Convention = {
  section: Section
  title: string
  files?: string[]
  /** Never these files. `layer: "next"` exempts them only in the Next config. */
  exempt?: Exemption[]
} & Record<Toolchain, Entry>

export type RuleList = Record<string, Convention>
