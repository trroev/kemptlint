// PROTOTYPE: three visual directions, at /a, /b and /c.
import starlight from "@astrojs/starlight"
import { defineConfig } from "astro/config"

const o = (name) => `./src/overrides/${name}.astro`

export default defineConfig({
  devToolbar: { enabled: false },
  integrations: [
    starlight({
      title: "kemptlint",
      components: { Head: o("Head"), Header: o("Header"), PageTitle: o("PageTitle"), Sidebar: o("Sidebar") },
      routeMiddleware: "./src/lib/route.ts",
      sidebar: ["a", "b", "c"].map((v) => ({ label: v, items: [{ autogenerate: { directory: `${v}/conventions` } }] })),
    }),
  ],
})
