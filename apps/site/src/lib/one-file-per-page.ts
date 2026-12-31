import type { Loader } from "astro/loaders"

import { readdir } from "node:fs/promises"
import { join } from "node:path"

const PAGE_FILE = /\.mdx?$/

export const oneFilePerPage = (base: string, loader: Loader): Loader => ({
  ...loader,
  load: async (context) => {
    const files = await readdir(join(process.cwd(), base), { recursive: true })
    const ids = files
      .filter((file) => PAGE_FILE.test(file))
      .map((file) => file.replace(PAGE_FILE, ""))
    const repeated = ids.filter((id, index) => ids.indexOf(id) !== index)
    if (repeated.length > 0) {
      throw new Error(
        `Pages with both a Markdown and an MDX file in ${base}: ${repeated.join(", ")}`
      )
    }
    await loader.load(context)
  },
})
