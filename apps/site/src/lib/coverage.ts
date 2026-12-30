import { enforcement, sections } from "./conventions.ts"

const rows = sections.map(({ conventions, name }) => ({
  conventions: conventions.map(({ id, title }) => ({
    entries: enforcement(id),
    id,
    title,
  })),
  name,
}))

export const notes: string[] = [
  ...new Set(
    rows
      .flatMap(({ conventions }) => conventions)
      .flatMap(({ entries }) => entries)
      .flatMap((entry) => ("notes" in entry ? entry.notes : []))
  ),
]

export const coverage = rows
