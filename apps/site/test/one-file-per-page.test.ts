import assert from "node:assert/strict"
import { describe, test } from "node:test"

import { refuseSecondFile } from "../src/lib/one-file-per-page.ts"

const PAGE = "src/content/docs/docs/biome.mdx"
const OTHER = "src/content/docs/docs/getting-started.mdx"
const GONE = "src/content/docs/docs/gone.mdx"

const store = (filePath: string, stored?: string) => () =>
  refuseSecondFile({
    collection: "docs",
    filePath,
    id: "page",
    root: new URL("../", import.meta.url),
    stored,
  })

describe("a page", () => {
  test("can't come from two files", () => {
    assert.throws(store(OTHER, PAGE), {
      message: `docs contains multiple entries with the same slug: \`page\`: ${PAGE} and ${OTHER}`,
    })
  })

  test("can be new", () => {
    assert.doesNotThrow(store(PAGE))
  })

  test("can be edited", () => {
    assert.doesNotThrow(store(PAGE, PAGE))
  })

  test("can be renamed", () => {
    assert.doesNotThrow(store(PAGE, GONE))
  })
})
