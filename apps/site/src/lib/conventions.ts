import type {
  Convention,
  Entry,
  RuleList,
  Section,
  Toolchain,
} from "../../../../packages/kemptlint/src/shape.ts"

import { conventions } from "../../../../packages/kemptlint/src/conventions.ts"
import { TOOLCHAIN_NAMES } from "../../../../packages/kemptlint/src/generate.ts"
import {
  SECTIONS,
  TOOLCHAINS,
} from "../../../../packages/kemptlint/src/shape.ts"

export type ConventionId = keyof typeof conventions

const list: RuleList = conventions

type NumberedConvention = {
  id: string
  number: string
  section: Section
  title: string
}

export const sections: {
  conventions: NumberedConvention[]
  name: Section
}[] = SECTIONS.map((name, sectionIndex) => ({
  conventions: Object.entries(list)
    .filter(([, { section }]) => section === name)
    .map(([id, { title }], index) => ({
      id,
      number: `${sectionIndex + 1}.${index + 1}`,
      section: name,
      title,
    })),
  name,
}))

export const findConvention = (id: string): NumberedConvention | undefined =>
  sections
    .flatMap(({ conventions: inSection }) => inSection)
    .find((convention) => convention.id === id)

export const entryOf = (id: string, toolchain: Toolchain): Entry => {
  const convention = list[id]
  if (!convention) {
    throw new Error(`${id}: not in the Canonical rule list`)
  }
  return convention[toolchain]
}

const settingsIn = (options: object, path: string[] = []): string[] =>
  Object.entries(options).flatMap(([key, value]) =>
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? settingsIn(value, [...path, key])
      : [[...path, key].join(".")]
  )

const rulesOf = (
  entry: Exclude<Entry, { gap: string }>,
  toolchain: Toolchain
): string[] => {
  if ("lint" in entry) {
    return [
      ...Object.keys(entry.lint),
      ...(entry.plugin ? [`plugin/${entry.plugin}`] : []),
    ]
  }
  return toolchain === "biome"
    ? settingsIn(entry.format)
    : Object.keys(entry.format)
}

export type Enforcement = { name: string; toolchain: Toolchain } & (
  | { gap: string; line: string }
  | { notes: string[]; rules: string[] }
)

export const enforcement = (id: string): Enforcement[] =>
  TOOLCHAINS.map((toolchain) => {
    const entry = entryOf(id, toolchain)
    const name = TOOLCHAIN_NAMES[toolchain]
    return "gap" in entry
      ? { gap: entry.gap, line: entry.line.text, name, toolchain }
      : {
          name,
          notes: entry.notes ?? [],
          rules: rulesOf(entry, toolchain),
          toolchain,
        }
  })

type Page = { data: Pick<Convention, "title">; id: string }

export const checkPages = (
  pages: readonly Page[],
  waiting: readonly string[]
): void => {
  const published = new Set(pages.map(({ id }) => id))
  const problems = [
    ...pages.flatMap(({ data, id }) => {
      const title = list[id]?.title
      if (title === undefined) {
        return [`${id}: this page has no Convention`]
      }
      return data.title === title
        ? []
        : [`${id}: the page's title is "${data.title}", the list's "${title}"`]
    }),
    ...Object.keys(list)
      .filter((id) => !(published.has(id) || waiting.includes(id)))
      .map((id) => `${id}: this Convention has no page`),
    ...waiting.flatMap((id) => {
      if (!(id in list)) {
        return [`${id}: waiting for a page, but it isn't a Convention`]
      }
      return published.has(id)
        ? [`${id}: has a page, so remove it from the waiting list`]
        : []
    }),
  ]
  if (problems.length > 0) {
    throw new Error(
      `Pages and the Canonical rule list disagree:\n${problems.join("\n")}`
    )
  }
}
