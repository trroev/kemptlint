// Read from source, because the list isn't one of the package's public exports.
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
  /** Its place in the list, such as 1.7. It changes when a Convention is added, so never link to it. */
  number: string
  section: Section
  title: string
}

/** The Canonical rule list by section, in order. */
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

const rulesOf = (id: string, entry: Entry): string[] => {
  if (!("lint" in entry)) {
    throw new Error(`${id}: a page can only show lint Rules so far`)
  }
  return Object.keys(entry.lint)
}

/** Each Toolchain, and its Rules for one Convention. */
export const enforcement = (
  id: string
): { name: string; rules: string[]; toolchain: Toolchain }[] => {
  const convention = list[id]
  if (!convention) {
    throw new Error(`${id}: not in the Canonical rule list`)
  }
  return TOOLCHAINS.map((toolchain) => ({
    name: TOOLCHAIN_NAMES[toolchain],
    rules: rulesOf(id, convention[toolchain]),
    toolchain,
  }))
}

type Page = { data: Pick<Convention, "title">; id: string }

/** Fails the build when the pages and the Canonical rule list disagree. */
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
