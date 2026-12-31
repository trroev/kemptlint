import { docsLoader } from "@astrojs/starlight/loaders"
import { docsSchema } from "@astrojs/starlight/schema"
import { glob } from "astro/loaders"
import { z } from "astro/zod"

import { oneFilePerPage } from "./lib/one-file-per-page.ts"
import { defineCollection } from "astro:content"

const CONVENTIONS = "src/content/conventions"

const text = z.string().min(1)

export const collections = {
  conventions: defineCollection({
    loader: oneFilePerPage(
      CONVENTIONS,
      glob({ base: CONVENTIONS, pattern: "**/*.{md,mdx}" })
    ),
    schema: z
      .strictObject({
        description: z.string(),
        fixture: text.optional(),
        invisible: z.literal(true).optional(),
        mistake: z.union([text, z.array(text).min(1)]).optional(),
        title: z.string(),
      })
      .refine(
        ({ invisible, mistake }) =>
          (invisible === undefined) !== (mistake === undefined),
        "Give the page either a mistake or invisible: true"
      ),
  }),
  docs: defineCollection({
    loader: oneFilePerPage("src/content/docs", docsLoader()),
    schema: docsSchema(),
  }),
}
