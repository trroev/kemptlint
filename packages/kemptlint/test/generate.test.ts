import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { biomeConfigs, coverageTable } from "../src/generate.ts"

const lint = (rules: Record<string, true | Record<string, unknown>>) => ({
  biome: { lint: rules },
})

describe("Biome configs", () => {
  test("rules are errors on top of the baseline, options sit beside the level", () => {
    const { base } = biomeConfigs({
      a: { title: "A", ...lint({ "style/noEnum": true }) },
      b: { title: "B", ...lint({ "complexity/useMaxParams": { max: 3 } }) },
    })
    assert.deepEqual(base.linter, {
      rules: {
        preset: "recommended",
        style: { noEnum: "error" },
        complexity: { useMaxParams: { level: "error", options: { max: 3 } } },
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

  test("conflicting options throw", () => {
    assert.throws(
      () =>
        biomeConfigs({
          a: { title: "A", ...lint({ "complexity/useMaxParams": { max: 3 } }) },
          b: { title: "B", ...lint({ "complexity/useMaxParams": { max: 4 } }) },
        }),
      /b: disagrees with another convention on max/,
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
      /b: style\/noEnum is shared by conventions with different file scopes/,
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
    assert.deepEqual(next, {
      overrides: [{ includes: ["proxy.ts"], linter: off }],
    })
  })
})

test("the coverage table marks gaps and numbers footnotes", () => {
  const table = coverageTable({
    a: {
      title: "No `a`",
      biome: { lint: { "nursery/a": true }, notes: ["Nursery."] },
    },
    b: {
      title: "No `b`",
      biome: { gap: "no rule", line: { section: "TypeScript", text: "B." } },
    },
    c: {
      title: "No `c`",
      biome: { lint: { "nursery/c": true }, notes: ["Broader.", "Nursery."] },
    },
  })
  assert.equal(
    table,
    `| Convention | Biome |
| --- | --- |
| No \`a\` | ✓ <sup>1</sup> |
| No \`b\` | **Gap**: no rule |
| No \`c\` | ✓ <sup>2, 1</sup> |

1. Nursery.
2. Broader.`,
  )
})
