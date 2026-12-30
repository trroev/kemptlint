import { getCollection } from "astro:content"

export const conventionLinks = async (): Promise<
  (id: string) => string | undefined
> => {
  const pages = await getCollection("conventions")
  const published = new Set(pages.map(({ id }) => id))
  return (id) => (published.has(id) ? `/conventions/${id}/` : undefined)
}
