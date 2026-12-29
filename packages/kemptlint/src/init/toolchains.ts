import type { Toolchain } from "../shape.ts"
import type { ConfigFile } from "./configs.ts"
import type { Package } from "./repo.ts"
import type { Tool } from "./tools.ts"

import { listedDomains } from "./biome-domains.ts"
import {
  biomeConfig,
  eslintConfig,
  oxfmtConfig,
  oxlintConfig,
  prettierConfig,
} from "./configs.ts"
import { missingTsconfig, newOptions, removedOptions } from "./tsconfig.ts"

export type ToolchainSetup = {
  label: string
  /** The tools it runs, so their configs are its own and not another setup's. */
  tools: Tool[]
  packages: string[]
  nextPackages: string[]
  scripts: { lint: string; format: string }
  /** The configs that point at kemptlint. The linter's comes first. */
  configs: [linter: ConfigFile, ...others: ConfigFile[]]
  domainsFor: (packages: Package[]) => string[]
  tsconfigProblems: (root: string, files: string[]) => string[]
  needsTypescript6: boolean
}

export const SETUPS: Record<Toolchain, ToolchainSetup> = {
  biome: {
    configs: [biomeConfig],
    domainsFor: listedDomains,
    label: "Biome",
    needsTypescript6: false,
    nextPackages: [],
    packages: ["@biomejs/biome"],
    scripts: {
      format: "biome check --write --linter-enabled=false",
      lint: "biome check --error-on-warnings",
    },
    tools: ["biome"],
    tsconfigProblems: () => [],
  },
  eslint: {
    configs: [eslintConfig, prettierConfig],
    domainsFor: () => [],
    label: "ESLint + Prettier",
    needsTypescript6: true,
    nextPackages: ["@next/eslint-plugin-next"],
    packages: [
      "eslint",
      "@eslint/js",
      "@eslint-react/eslint-plugin",
      "eslint-config-prettier",
      "eslint-plugin-import-x",
      "eslint-plugin-jsx-a11y-x",
      "eslint-plugin-package-json",
      "eslint-plugin-perfectionist",
      "eslint-plugin-promise",
      "eslint-plugin-react-hooks",
      "eslint-plugin-unicorn",
      "globals",
      "prettier",
      "typescript-eslint",
    ],
    scripts: {
      format:
        "eslint --fix --config node_modules/kemptlint/dist/eslint/imports.js . && prettier --write .",
      lint: "eslint --max-warnings=0 . && prettier --check .",
    },
    tools: ["eslint", "prettier"],
    tsconfigProblems: (root, files) => [
      ...missingTsconfig(files),
      ...newOptions(root, files),
    ],
  },
  oxlint: {
    configs: [oxlintConfig, oxfmtConfig],
    domainsFor: () => [],
    label: "oxlint + oxfmt",
    needsTypescript6: false,
    nextPackages: [],
    packages: ["oxlint", "oxlint-tsgolint", "oxfmt"],
    scripts: {
      format: "oxfmt",
      lint: "oxlint --deny-warnings && oxfmt --check",
    },
    tools: ["oxlint", "oxfmt"],
    tsconfigProblems: removedOptions,
  },
}
