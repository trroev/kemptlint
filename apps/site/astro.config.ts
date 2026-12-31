import starlight from "@astrojs/starlight"
import { defineConfig, fontProviders } from "astro/config"

export default defineConfig({
  fonts: [
    {
      cssVariable: "--font-display",
      fallbacks: ["Times New Roman", "serif"],
      name: "Libre Caslon Condensed",
      options: {
        variants: [
          {
            src: ["./src/fonts/libre-caslon-condensed-latin-wght-normal.woff2"],
            style: "normal",
            weight: "400 700",
          },
          {
            src: ["./src/fonts/libre-caslon-condensed-latin-wght-italic.woff2"],
            style: "italic",
            weight: "400 700",
          },
        ],
      },
      provider: fontProviders.local(),
    },
    {
      cssVariable: "--font-text",
      fallbacks: ["Georgia", "serif"],
      name: "Libre Caslon Text",
      options: {
        variants: [
          {
            src: ["./src/fonts/libre-caslon-text-latin-400-normal.woff2"],
            style: "normal",
            weight: 400,
          },
          {
            src: ["./src/fonts/libre-caslon-text-latin-400-italic.woff2"],
            style: "italic",
            weight: 400,
          },
          {
            src: ["./src/fonts/libre-caslon-text-latin-700-normal.woff2"],
            style: "normal",
            weight: 700,
          },
        ],
      },
      provider: fontProviders.local(),
    },
    {
      cssVariable: "--font-code",
      fallbacks: ["ui-monospace", "monospace"],
      name: "Commit Mono",
      options: {
        variants: [
          {
            src: ["./src/fonts/commit-mono-latin-400-normal.woff2"],
            style: "normal",
            weight: 400,
          },
        ],
      },
      provider: fontProviders.local(),
    },
  ],
  integrations: [
    starlight({
      components: {
        Head: "./src/overrides/head.astro",
        Header: "./src/overrides/header.astro",
        PageTitle: "./src/overrides/page-title.astro",
        Sidebar: "./src/overrides/sidebar.astro",
      },
      customCss: ["./src/styles/variables.css", "./src/styles/starlight.css"],
      expressiveCode: false,
      sidebar: [
        { items: ["docs/getting-started"], label: "Start here" },
        {
          items: ["docs/biome", "docs/oxlint-oxfmt", "docs/eslint-prettier"],
          label: "Toolchains",
        },
        {
          items: [
            "docs/library-rules",
            "docs/overrides",
            "docs/tsconfig",
            "docs/coding-standards",
          ],
          label: "Your repo",
        },
        { items: ["docs/cli", "docs/versioning"], label: "Reference" },
      ],
      title: "kemptlint",
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: {
        bg: "transparent",
        fg: "inherit",
        name: "one-colour",
        settings: [],
        type: "light",
      },
    },
  },
  prerenderConflictBehavior: "error",
})
