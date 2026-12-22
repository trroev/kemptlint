// PROTOTYPE - the shape of the canonical rule list.
export type Toolchain = 'biome' | 'ox' | 'eslint'

/** Printed as coverage-table footnotes. */
export type Note = 'nursery' | 'type-aware' | 'needs TypeScript below 6.1' | (string & {})

/** `true`, or the rule's options in that tool's own format. */
type Options = true | object | unknown[]

export type Entry =
  | { lint: Record<string, Options>; notes?: Note[] } // one or several rules, in the tool's own names
  | { format: object; notes?: Note[] } // a fragment of the formatter's own config
  | { gap: string } // why

export type Convention = {
  title: string
  /** Only these files. Default: every TS and JS file. */
  files?: string[]
  /** Never these files. `layer: 'next'` exempts them only in the Next config. */
  exempt?: { files: string[]; layer?: 'next' }[]
} & Record<Toolchain, Entry>
