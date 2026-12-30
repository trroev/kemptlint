import type { CollectionEntry } from "astro:content"
import type { Examples } from "./examples.ts"

import { checkPages } from "./conventions.ts"
import { testExamples } from "./examples.ts"
import { WAITING } from "./waiting.ts"
import { getCollection } from "astro:content"

type ConventionPages = {
  pages: CollectionEntry<"conventions">[]
  tested: Map<string, Examples>
}

const load = async (): Promise<ConventionPages> => {
  const pages = await getCollection("conventions")
  checkPages(pages, WAITING)
  return { pages, tested: await testExamples(pages) }
}

let loading: Promise<ConventionPages> | undefined

export const conventionPages = (): Promise<ConventionPages> => {
  loading ??= load().catch((error: unknown) => {
    loading = undefined
    throw error
  })
  return loading
}

export const conventionLinks = async (): Promise<
  (id: string) => string | undefined
> => {
  const pages = await getCollection("conventions")
  const published = new Set(pages.map(({ id }) => id))
  return (id) => (published.has(id) ? `/conventions/${id}/` : undefined)
}
