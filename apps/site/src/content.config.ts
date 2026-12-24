import { existsSync } from "node:fs"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

import { defineCollection } from "astro:content"

export const collections = {
  conventions: defineCollection({
    loader: glob({
      base: "./src/content/conventions",
      // Astro only warns about two files with one id, and drops one of them.
      generateId: ({ base, entry }) => {
        const id = entry.replace(/\.mdx?$/, "")
        if (entry.endsWith(".mdx") && existsSync(new URL(`${id}.md`, base))) {
          throw new Error(
            `${id}: this Convention has both a .md and a .mdx page`
          )
        }
        return id
      },
      pattern: "**/*.{md,mdx}",
    }),
    schema: z.strictObject({ description: z.string(), title: z.string() }),
  }),
}
