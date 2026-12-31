import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { test } from "node:test"
import { expect } from "@playwright/test"

import { build } from "../test-support/build.ts"
import { checkLinks } from "../test-support/links.ts"

const PLANTED = `---
title: Planted
---

## Here

[Here](#here), [a page](/docs/biome/), [a heading](/docs/biome/#arrays),
[no page](/docs/nowhere/), [only a folder](/docs), [no heading](#nowhere),
[no heading there](/docs/biome/#nowhere), [elsewhere](https://example.com/nowhere/)
`

test("every internal link works, and a dead one is found", async () => {
  await using site = await build((copy) =>
    writeFile(join(copy, "src/content/docs/docs/planted.md"), PLANTED)
  )
  expect(site.failure).toBeUndefined()
  const { checked, dead } = await checkLinks(site.dir)
  expect(dead).toEqual([
    "docs/planted/index.html: /docs/nowhere/",
    "docs/planted/index.html: /docs",
    "docs/planted/index.html: #nowhere",
    "docs/planted/index.html: /docs/biome/#nowhere",
  ])
  expect(checked).toBeGreaterThan(200)
})
