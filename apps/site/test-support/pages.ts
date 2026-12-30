import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"

type NewPage = {
  id: string
  mistake: string
  right?: string
  text?: string
  title: string
  wrong?: string
}

export const publish = async (
  site: string,
  { id, mistake, right, text = `Why ${id} is held.`, title, wrong }: NewPage
): Promise<void> => {
  const waiting = join(site, "src/lib/waiting.ts")
  const list = await readFile(waiting, "utf8")
  await writeFile(waiting, list.replace(`  "${id}",\n`, ""))
  await writeFile(
    join(site, `src/content/conventions/${id}.md`),
    `---\ntitle: ${title}\ndescription: A page for the tests.\nmistake: ${JSON.stringify(mistake)}\n---\n\n${text}\n`
  )
  const examples = join(site, "src/examples", id)
  await mkdir(examples, { recursive: true })
  for (const [name, code] of Object.entries({ right, wrong })) {
    if (code !== undefined) {
      await writeFile(join(examples, `${name}.ts`), code)
    }
  }
}
