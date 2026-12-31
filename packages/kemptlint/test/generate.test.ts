import type { RuleOptions } from "../src/shape.ts"

import assert from "node:assert/strict"
import { describe, test } from "node:test"

import {
  biomeConfigs,
  coverageTable,
  eslintParts,
  oxlintConfigs,
} from "../src/generate.ts"

const gap = { gap: "no rule", line: { section: "TypeScript", text: "Gap." } }

const lint = (rules: Record<string, RuleOptions>) => ({
  section: "Types" as const,
  biome: { lint: rules },
  eslint: gap,
  oxlint: gap,
})

describe("Biome configs", () => {
  test("rules are errors on top of the baseline, options sit beside the level", () => {
    const { base } = biomeConfigs({
      a: { title: "A", ...lint({ "style/noEnum": true }) },
      b: { title: "B", ...lint({ "complexity/useMaxParams": { max: 3 } }) },
    })
    assert.deepEqual((base.linter as { rules: unknown }).rules, {
      preset: "recommended",
      style: { noEnum: "error" },
      complexity: {
        noUselessSwitchCase: "off",
        useMaxParams: { level: "error", options: { max: 3 } },
      },
    })
  })

  test("identical options from two conventions are merged once", () => {
    const sorted = lint({
      "assist/source/organizeImports": { groups: [":NODE:"] },
    })
    const { base } = biomeConfigs({
      a: { title: "A", ...sorted },
      b: { title: "B", ...sorted },
    })
    assert.deepEqual(base.assist, {
      actions: {
        source: {
          organizeImports: { level: "on", options: { groups: [":NODE:"] } },
        },
      },
    })
  })

  test("a plugin is found from kemptlint's own folder", () => {
    const { base } = biomeConfigs({
      a: {
        title: "A",
        ...lint({}),
        biome: { lint: { "style/noEnum": true }, plugin: "no-enum" },
      },
    })
    assert.deepEqual(base.plugins, [
      { path: "./no-enum.grit", resolutionKind: "config" },
    ])
  })

  test("a plugin for only some files throws, because its scope would be lost", () => {
    const biome = { lint: { "style/noEnum": true }, plugin: "no-enum" } as const
    for (const scope of [
      { files: ["*.ts"] },
      { exempt: [{ files: ["*.ts"] }] },
    ]) {
      assert.throws(
        () => biomeConfigs({ a: { title: "A", ...lint({}), biome, ...scope } }),
        /a: a plugin can't be limited to some files/
      )
    }
  })

  test("conflicting options throw", () => {
    assert.throws(
      () =>
        biomeConfigs({
          a: { title: "A", ...lint({ "complexity/useMaxParams": { max: 3 } }) },
          b: { title: "B", ...lint({ "complexity/useMaxParams": { max: 4 } }) },
        }),
      /b: disagrees with another convention on max/
    )
  })

  test("one rule shared by conventions with different file scopes throws", () => {
    assert.throws(
      () =>
        biomeConfigs({
          a: { title: "A", ...lint({ "style/noEnum": true }) },
          b: {
            title: "B",
            files: ["**/*.ts"],
            ...lint({ "style/noEnum": true }),
          },
        }),
      /b: style\/noEnum is shared by conventions with different file scopes/
    )
  })

  test("exemptions turn the rule off, the Next ones only in the Next config", () => {
    const { base, next } = biomeConfigs({
      a: {
        title: "A",
        exempt: [
          { files: ["*.config.*"] },
          { files: ["proxy.ts"], layer: "next" },
        ],
        ...lint({ "style/noDefaultExport": true }),
      },
    })
    const off = { rules: { style: { noDefaultExport: "off" } } }
    assert.deepEqual(base.overrides, [
      { includes: ["*.config.*"], linter: off },
    ])
    assert.deepEqual(next.overrides, [{ includes: ["proxy.ts"], linter: off }])
  })
})

describe("oxlint configs", () => {
  const ox = (rules: Record<string, RuleOptions>) => ({
    section: "Types" as const,
    biome: gap,
    eslint: gap,
    oxlint: { lint: rules },
  })

  test("rules are errors on top of the baseline, options follow the level", () => {
    const { base } = oxlintConfigs({
      a: { title: "A", ...ox({ "eslint/no-var": true }) },
      b: { title: "B", ...ox({ "eslint/max-params": { max: 3 } }) },
      c: { title: "C", ...ox({ "eslint/curly": "all" }) },
      d: {
        title: "D",
        ...ox({ "eslint/no-restricted-globals": { __dirname: "No." } }),
      },
    })
    assert.deepEqual(base.categories, { correctness: "warn" })
    assert.deepEqual(base.rules, {
      "eslint/curly": ["error", "all"],
      "eslint/max-params": ["error", { max: 3 }],
      "eslint/no-restricted-globals": [
        "error",
        { message: "No.", name: "__dirname" },
      ],
      "eslint/no-var": "error",
    })
  })

  test("file scopes and exemptions are overrides, the Next ones only in the Next config", () => {
    const { base, next } = oxlintConfigs({
      a: {
        title: "A",
        exempt: [
          { files: ["*.config.*"] },
          { files: ["proxy.ts"], layer: "next" },
        ],
        ...ox({ "import/no-default-export": true }),
      },
      b: { title: "B", files: ["**/*.ts"], ...ox({ "eslint/no-var": true }) },
    })
    const off = { "import/no-default-export": "off" }
    assert.deepEqual(base.overrides, [
      { files: ["**/*.ts"], rules: { "eslint/no-var": "error" } },
      { files: ["*.config.*"], rules: off },
    ])
    assert.deepEqual(next.overrides, [{ files: ["proxy.ts"], rules: off }])
  })

  test("formatting goes in the oxfmt config", () => {
    const { format } = oxlintConfigs({
      a: {
        section: "Types",
        title: "A",
        biome: gap,
        eslint: gap,
        oxlint: { format: { semi: false } },
      },
      b: {
        section: "Types",
        title: "B",
        biome: gap,
        eslint: gap,
        oxlint: { format: { printWidth: 80 } },
      },
    })
    assert.deepEqual(format, { printWidth: 80, semi: false })
  })
})

describe("ESLint parts", () => {
  const es = (rules: Record<string, RuleOptions>) => ({
    section: "Types" as const,
    biome: gap,
    eslint: { lint: rules },
    oxlint: gap,
  })

  test("a list is several options in a row, and conventions that share a rule are joined", () => {
    const { rules } = eslintParts({
      a: { title: "A", ...es({ "no-restricted-syntax": ["A"] }) },
      b: { title: "B", ...es({ "no-restricted-syntax": ["B"] }) },
      c: { title: "C", ...es({ curly: "all", "no-var": true }) },
      d: { title: "D", ...es({ "no-restricted-globals": { a: "No." } }) },
    })
    assert.deepEqual(rules, {
      curly: ["error", "all"],
      "no-restricted-globals": ["error", { message: "No.", name: "a" }],
      "no-restricted-syntax": ["error", "A", "B"],
      "no-var": "error",
    })
  })

  test("JavaScript files lose what only TypeScript can check, and keep the rest of a shared rule", () => {
    const { javascript } = eslintParts({
      a: { title: "A", ...es({ naming: ["A"], "no-var": true }) },
      b: {
        section: "Types",
        title: "B",
        biome: gap,
        eslint: { lint: { naming: ["B"], typed: true }, typescriptOnly: true },
        oxlint: gap,
      },
    })
    assert.deepEqual(javascript, { naming: ["error", "A"], typed: "off" })
  })

  test("exemptions turn the rule off, the Next ones only in the Next config", () => {
    const { next, overrides } = eslintParts({
      a: {
        title: "A",
        exempt: [
          { files: ["*.config.*"] },
          { files: ["proxy.ts"], layer: "next" },
        ],
        ...es({ "import-x/no-default-export": true }),
      },
      b: { title: "B", files: ["**/*.ts"], ...es({ "no-var": true }) },
    })
    const off = { "import-x/no-default-export": "off" }
    assert.deepEqual(overrides, [
      { files: ["**/*.ts"], rules: { "no-var": "error" } },
      { files: ["*.config.*"], rules: off },
    ])
    assert.deepEqual(next, [{ files: ["proxy.ts"], rules: off }])
  })
})

test("the coverage table marks gaps and numbers footnotes", () => {
  const table = coverageTable({
    a: {
      section: "Types",
      title: "No `a`",
      biome: { lint: { "nursery/a": true }, notes: ["Nursery."] },
      eslint: { lint: { a: true }, notes: ["Typed."] },
      oxlint: { lint: { "eslint/a": true } },
    },
    b: {
      section: "Types",
      title: "No `b`",
      biome: gap,
      eslint: gap,
      oxlint: { format: { b: false }, notes: ["Typed."] },
    },
    c: {
      section: "Types",
      title: "No `c`",
      biome: { lint: { "nursery/c": true }, notes: ["Broader.", "Nursery."] },
      eslint: { format: { c: false } },
      oxlint: gap,
    },
  })
  assert.equal(
    table,
    `| Convention | Biome | oxlint + oxfmt | ESLint + Prettier |
| --- | --- | --- | --- |
| No \`a\` | ✓ <sup>1</sup> | ✓ | ✓ <sup>2</sup> |
| No \`b\` | **Gap**: no rule | ✓ <sup>2</sup> | **Gap**: no rule |
| No \`c\` | ✓ <sup>3, 1</sup> | **Gap**: no rule | ✓ |

1. Nursery.
2. Typed.
3. Broader.`
  )
})
