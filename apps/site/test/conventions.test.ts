import assert from "node:assert/strict"
import { appendFile, copyFile, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { describe, test } from "node:test"

import { build } from "../test-support/build.ts"

const PAGE = "src/content/conventions/no-any.md"
const WAITING = "src/lib/waiting.ts"

const replace = async (file: string, from: string, to: string) => {
  const text = await readFile(file, "utf8")
  assert.ok(text.includes(from), `${file} has no ${from}`)
  await writeFile(file, text.replace(from, to))
}

/** Adds an id to the list of Conventions that still wait for a page. */
const wait = (site: string, id: string) =>
  replace(
    join(site, WAITING),
    "ConventionId[] = [",
    `ConventionId[] = ["${id}",`
  )

const textOf = (html: string) =>
  html
    .replace(/^[\s\S]*<main[^>]*>|<\/main>[\s\S]*$/g, "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")

test("a convention page shows its title, its Rationale and each Toolchain's Rule", async () => {
  await using site = await build((copy) =>
    appendFile(join(copy, PAGE), "\nThe Rationale's last line.\n")
  )
  assert.equal(site.failure, undefined)
  const html = await readFile(
    join(site.dir, "conventions/no-any/index.html"),
    "utf8"
  )
  assert.match(html, /<title>No any \| kemptlint<\/title>/)
  assert.match(html, /<h1[^>]*>\s*No <code>any<\/code>\s*<\/h1>/)
  const text = textOf(html)
  assert.match(text, /The Rationale.s last line\./)
  assert.match(text, /Biome Covered by suspicious\/noExplicitAny/)
  assert.match(text, /oxlint \+ oxfmt Covered by typescript\/no-explicit-any/)
  assert.match(
    text,
    /ESLint \+ Prettier Covered by @typescript-eslint\/no-explicit-any/
  )
})

const BROKEN: Record<
  string,
  { change: (site: string) => Promise<void>; message: string }
> = {
  "a Convention has no page and isn't waiting for one": {
    change: (site) => rm(join(site, PAGE)),
    message: "no-any: this Convention has no page",
  },
  "a Convention that has a page is still on the waiting list": {
    change: (site) => wait(site, "no-any"),
    message: "no-any: has a page, so remove it from the waiting list",
  },
  "a Convention has both a Markdown and an MDX page": {
    change: (site) => copyFile(join(site, PAGE), join(site, `${PAGE}x`)),
    message: "multiple entries with the same slug: `no-any`",
  },
  "a page has no Convention": {
    change: (site) =>
      writeFile(
        join(site, "src/content/conventions/no-such-thing.md"),
        "---\ntitle: No such thing\ndescription: None\n---\n"
      ),
    message: "no-such-thing: this page has no Convention",
  },
  "a page's title differs from the list": {
    change: (site) => replace(join(site, PAGE), "No `any`", "Never `any`"),
    message:
      'no-any: the page\'s title is "Never `any`", the list\'s "No `any`"',
  },
  "the waiting list names something that isn't a Convention": {
    change: (site) => wait(site, "no-such-thing"),
    message: "no-such-thing: waiting for a page, but it isn't a Convention",
  },
}

describe("the build fails when", { concurrency: true }, () => {
  for (const [reason, { change, message }] of Object.entries(BROKEN)) {
    test(reason, async () => {
      await using site = await build(change)
      assert.ok(site.failure?.includes(message), site.failure ?? "it passed")
    })
  }
})
