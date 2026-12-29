import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"

/** Publishes a page for a Convention that's still waiting for one. */
export const publish = async (
  site: string,
  {
    id,
    text = `Why ${id} is held.`,
    title,
  }: { id: string; text?: string; title: string }
): Promise<void> => {
  const waiting = join(site, "src/lib/waiting.ts")
  const list = await readFile(waiting, "utf8")
  await writeFile(waiting, list.replace(`  "${id}",\n`, ""))
  await writeFile(
    join(site, `src/content/conventions/${id}.md`),
    `---\ntitle: ${title}\ndescription: A page for the tests.\n---\n\n${text}\n`
  )
}
