import { glob } from "astro/loaders"
import { z } from "astro/zod"

import { defineCollection } from "astro:content"

export const collections = {
  conventions: defineCollection({
    loader: glob({
      base: "./src/content/conventions",
      pattern: "**/*.{md,mdx}",
    }),
    schema: z.strictObject({
      description: z.string(),
      mistake: z.string().min(1),
      title: z.string(),
    }),
  }),
}
