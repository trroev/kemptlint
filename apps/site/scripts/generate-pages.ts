// PROTOTYPE: writes one MDX page per convention, per variant.
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

import { conventions } from "../../../packages/kemptlint/src/conventions.ts"

const RATIONALE: Record<string, string> = {
  "no-any":
    "`any` doesn't describe a value. It switches the type checker off, and it spreads: whatever touches an `any` stops being checked too. `unknown` accepts the same values, but makes you look at one before you use it.",
  "no-enum":
    "An `enum` is one of the few parts of TypeScript that emits code of its own, so tools that only strip types can't run it. A union does the same job, and is gone by the time the code runs.",
}

const docs = join(import.meta.dirname, "../src/content/docs")
const INDEX = `---
title: Conventions
sidebar:
  order: -1
---

import Coverage from "../../../../components/CoverageA.astro"

<Coverage />
`
Object.entries(conventions).forEach(([id, { title }], index) => {
  for (const variant of ["a", "b", "c"]) {
    const dir = join(docs, variant, "conventions")
    if (index === 0) {
      rmSync(dir, { force: true, recursive: true })
      mkdirSync(dir, { recursive: true })
      if (variant === "a") writeFileSync(join(dir, "index.mdx"), INDEX)
    }
    writeFileSync(
      join(dir, `${id}.mdx`),
      `---
title: ${JSON.stringify(title.replaceAll("`", ""))}
sidebar:
  order: ${index}
---

import Convention from "../../../../components/Convention.astro"

<Convention id="${id}" drafted={${id in RATIONALE}}>

${RATIONALE[id] ?? "Rationale not written yet."}

</Convention>
`
    )
  }
})
