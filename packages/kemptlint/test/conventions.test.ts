import assert from "node:assert/strict"
import { test } from "node:test"

import { conventions } from "../src/conventions.ts"
import { SECTIONS } from "../src/shape.ts"

test("conventions are listed section by section, in the order of SECTIONS", () => {
  const sections = Object.values(conventions).map(({ section }) => section)
  assert.deepEqual(
    sections.filter((section, index) => section !== sections[index - 1]),
    SECTIONS
  )
})
