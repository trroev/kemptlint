import starlight from "@astrojs/starlight"
import { defineConfig } from "astro/config"

export default defineConfig({
  integrations: [starlight({ title: "kemptlint" })],
  // Also fails the build when two content files share an id, such as a `.md` and a `.mdx`.
  prerenderConflictBehavior: "error",
})
