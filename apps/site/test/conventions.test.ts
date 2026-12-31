import assert from "node:assert/strict"
import {
  appendFile,
  copyFile,
  mkdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises"
import { dirname, join } from "node:path"
import { after, before, describe, test } from "node:test"

import { build } from "../test-support/build.ts"
import { publish } from "../test-support/pages.ts"

const PAGE = "src/content/conventions/no-any.md"
const WAITING = "src/lib/waiting.ts"

const replace = async (file: string, from: string, to: string) => {
  const text = await readFile(file, "utf8")
  assert.ok(text.includes(from), `${file} has no ${from}`)
  await writeFile(file, text.replace(from, to))
}

const wait = (site: string, id: string) =>
  replace(
    join(site, WAITING),
    "ConventionId[] = [",
    `ConventionId[] = ["${id}",`
  )

const RIGHT = "src/examples/no-any/right.ts"
const PASSES = "export const answer = 42\n"

const REACT_EXAMPLE = `import type { ReactNode } from "react"

type User = { name: string }
type Props = { children: ReactNode; users: User[] }

export const Portrait = ({ children, users }: Props) => {
  const user = users[0]
  if (!user) {
    return null
  }
  return (
    <figure>
      <img alt={user.name} src="/portrait.png" />
      {children}
    </figure>
  )
}
`

const rewrite = (file: string, text: string) => (site: string) =>
  writeFile(join(site, file), text)

const pageIn = (dir: string, id: string) =>
  readFile(join(dir, `conventions/${id}/index.html`), "utf8")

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

test("a page shows its Fixture and right example, or its own wrong example, with the mistake marked", async () => {
  await using site = await build((copy) =>
    publish(copy, {
      id: "no-semicolons",
      mistake: ";",
      title: "No semicolons",
    })
  )
  assert.equal(site.failure, undefined)
  const any = await pageIn(site.dir, "no-any")
  assert.match(any, /\(value: <mark[^>]*>any<\/mark>\): string/)
  assert.match(
    textOf(any),
    /Wrong .*Right export const parse = \(value: unknown\)/
  )
  const own = await pageIn(site.dir, "no-enum")
  assert.match(own, /<mark[^>]*>enum Color<\/mark>/)
  assert.match(textOf(own), /Wrong .*Green = .*Right export type Color/)

  const semicolons = await pageIn(site.dir, "no-semicolons")
  assert.match(semicolons, /answer = 42<mark[^>]*>;<\/mark>/)
  const text = textOf(semicolons)
  assert.match(text, /Right export const answer = 42 Enforcement/)
  assert.match(text, /Covered by javascript\.formatter\.semicolons/)
  assert.match(
    text,
    /\$ biome check --error-on-warnings src\/no-semicolons\.ts/
  )
  assert.match(text, /Covered by semi \$ oxfmt --check src\/no-semicolons\.ts/)
  assert.match(
    text,
    /Covered by semi \$ prettier --check src\/no-semicolons\.ts/
  )
})

const marksIn = (html: string) =>
  [...html.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map(([, text = ""]) =>
    text
      .replaceAll(/&#34;|&quot;/g, '"')
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
  )

describe("the published examples that aren't one simple file", () => {
  let site: Awaited<ReturnType<typeof build>>
  before(async () => {
    site = await build()
    assert.equal(site.failure, undefined)
  })
  after(() => site[Symbol.asyncDispose]())

  test("array-syntax shows one file of its Fixture, and Biome's plugin", async () => {
    const html = await pageIn(site.dir, "array-syntax")
    assert.deepEqual(marksIn(html), ["Array<string>"])
    const text = textOf(html)
    assert.match(
      text,
      /Biome Covered by style\/useConsistentArrayType , plugin\/array-syntax Partly/
    )
    assert.match(text, /\$ oxlint --deny-warnings src\/array-syntax\.ts/)
    assert.doesNotMatch(text, /\]\(#|simple\.ts/)
  })

  test("no-import-cycles shows and checks both files", async () => {
    const html = await pageIn(site.dir, "no-import-cycles")
    assert.deepEqual(marksIn(html), ['"./odd"', '"./even"'])
    const text = textOf(html)
    assert.match(
      text,
      /Wrong even\.ts import .* odd\.ts import .* Right parity\.ts export/
    )
    assert.match(
      text,
      /\$ biome check --error-on-warnings src\/no-import-cycles /
    )
    for (const output of text.split("$ ").slice(1)) {
      assert.match(output, /src\/no-import-cycles\/even\.ts/)
      assert.match(output, /src\/no-import-cycles\/odd\.ts/)
    }
  })

  test("kebab-case-files marks the file's name, and nothing in the code", async () => {
    const html = await pageIn(site.dir, "kebab-case-files")
    assert.deepEqual(marksIn(html), ["userName.ts"])
    const text = textOf(html)
    assert.match(
      text,
      /Wrong userName\.ts export const userName = .* Right user-name\.ts export/
    )
    assert.match(
      text,
      /\$ eslint --max-warnings=0 src\/kebab-case-files\/userName\.ts /
    )
  })

  test("no-duplicate-dependencies shows its package.json, and the Gap", async () => {
    const html = await pageIn(site.dir, "no-duplicate-dependencies")
    assert.deepEqual(marksIn(html), [
      '"react": "^19.0.0"',
      '"react": "^19.0.0"',
    ])
    const text = textOf(html)
    assert.match(text, /Wrong package\.json \{.* Right package\.json \{/)
    assert.match(
      text,
      /oxlint \+ oxfmt Gap .* adds this to CODING_STANDARDS\.md .* ESLint/
    )
  })

  test("lf-line-endings shows only the output", async () => {
    const html = await pageIn(site.dir, "lf-line-endings")
    assert.deepEqual(marksIn(html), [])
    assert.doesNotMatch(html, /<figure|>\s*Examples\s*</)
    const text = textOf(html)
    for (const command of [
      "biome check --error-on-warnings",
      "oxfmt --check",
      "prettier --check",
    ]) {
      assert.ok(text.includes(`$ ${command} src/lf-line-endings.ts`), command)
    }
  })
})

test("a right example can use React, a plain image and a checked array item", async () => {
  await using site = await build(async (copy) => {
    await rm(join(copy, RIGHT))
    await writeFile(join(copy, `${RIGHT}x`), REACT_EXAMPLE)
  })
  assert.equal(site.failure, undefined)
})

test("a page shows the list's notes under their Toolchain", async () => {
  await using site = await build((copy) =>
    publish(copy, {
      id: "exhaustive-switch",
      mistake: "switch (kind)",
      right: PASSES,
      title: "A `switch` over a union handles every case",
    })
  )
  assert.equal(site.failure, undefined)
  const text = textOf(await pageIn(site.dir, "exhaustive-switch"))
  assert.match(
    text,
    /useExhaustiveSwitchCases Relies on a Biome nursery rule, .* \$ biome check/
  )
  assert.match(
    text,
    /switch-exhaustiveness-check Needs type information, so oxlint runs with oxlint-tsgolint .* \$ oxlint/
  )
})

test("tool output is the same in every build, whatever runs it", async () => {
  const change = (copy: string) =>
    publish(copy, {
      id: "no-semicolons",
      mistake: ";",
      title: "No semicolons",
    })
  await using plain = await build(change, {
    CLAUDECODE: "",
    GITHUB_ACTIONS: "",
  })
  await using other = await build(change, {
    CLAUDECODE: "1",
    GITHUB_ACTIONS: "true",
  })
  assert.equal(plain.failure, undefined)
  assert.equal(other.failure, undefined)
  for (const id of ["no-any", "no-enum", "no-semicolons"]) {
    const html = await pageIn(plain.dir, id)
    assert.equal(await pageIn(other.dir, id), html)
    const text = textOf(html)
    assert.match(text, /Checked 1 file\. No fixes applied\./)
    assert.doesNotMatch(text, /\d ?[mµn]?s\b|threads|kemptlint-examples|\/tmp/)
  }
  assert.match(
    textOf(await pageIn(plain.dir, "no-any")),
    /╭─\[src\/no-any\.ts:1:30\].*Found 0 warnings and 1 error\./
  )
})

const BOTH_OR_NEITHER =
  "conventions → no-any data does not match collection schema.\n\n  ****: Give the page either a mistake or invisible: true"

const publishText = async (site: string, file: string, text: string) => {
  await mkdir(dirname(join(site, file)), { recursive: true })
  await writeFile(join(site, file), text)
}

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
  "a docs page has both a Markdown and an MDX file": {
    change: (site) =>
      copyFile(
        join(site, "src/content/docs/docs/biome.mdx"),
        join(site, "src/content/docs/docs/biome.md")
      ),
    message: "multiple entries with the same slug: `docs/biome`",
  },
  "a docs page has a second file in a folder": {
    change: async (site) => {
      await mkdir(join(site, "src/content/docs/docs/biome"))
      await writeFile(
        join(site, "src/content/docs/docs/biome/index.md"),
        "---\ntitle: Biome\n---\n"
      )
    },
    message: "multiple entries with the same slug: `docs/biome`",
  },
  "a page has no Convention": {
    change: (site) =>
      writeFile(
        join(site, "src/content/conventions/no-such-thing.md"),
        "---\ntitle: No such thing\ndescription: None\nmistake: x\n---\n"
      ),
    message: "no-such-thing: this page has no Convention",
  },
  "a page's title differs from the list": {
    change: (site) => replace(join(site, PAGE), "No `any`", "Never `any`"),
    message:
      'no-any: the page\'s title is "Never `any`", the list\'s "No `any`"',
  },
  "a formatter doesn't catch a wrong example": {
    change: (site) =>
      publish(site, {
        id: "no-semicolons",
        mistake: "42",
        title: "No semicolons",
        wrong: PASSES,
      }),
    message: "no-semicolons: oxlint + oxfmt doesn't catch the wrong example",
  },
  "a wrong example only breaks another Convention's Rule": {
    change: rewrite("src/examples/no-any/wrong.ts", "export var any = 42\n"),
    message:
      "no-any: Biome doesn't catch the wrong example\nno-any: oxlint + oxfmt doesn't catch the wrong example\nno-any: ESLint + Prettier doesn't catch the wrong example",
  },
  "a page has no right example": {
    change: (site) => rm(join(site, RIGHT)),
    message: "no-any: this page has no right example",
  },
  "a page's mistake is in its wrong example twice": {
    change: (site) => replace(join(site, PAGE), "mistake: any", "mistake: e"),
    message: 'no-any: the mistake "e" must be in the wrong example once, not',
  },
  "a page's mistake isn't in its wrong example": {
    change: (site) => replace(join(site, PAGE), "mistake: any", "mistake: all"),
    message:
      'no-any: the mistake "all" must be in the wrong example once, not 0 times',
  },
  "a page's mistake is in its wrong example less often than it's listed": {
    change: (site) =>
      replace(join(site, PAGE), "mistake: any", "mistake: [any, any]"),
    message:
      'no-any: the mistake "any" must be in the wrong example 2 times, not once',
  },
  "a page's mistake is only in part of another one": {
    change: (site) =>
      replace(join(site, PAGE), "mistake: any", 'mistake: [any, "any)"]'),
    message:
      'no-any: the mistake "any" must be in the wrong example once, not 0 times',
  },
  "a page names a file that its Fixture doesn't have": {
    change: (site) =>
      replace(
        join(site, "src/content/conventions/array-syntax.md"),
        "fixture: simple.ts",
        "fixture: missing.ts"
      ),
    message: "array-syntax: its Fixture has no file missing.ts",
  },
  "a page has both a mistake and an invisible one": {
    change: (site) =>
      replace(
        join(site, PAGE),
        "mistake: any",
        "mistake: any\ninvisible: true"
      ),
    message: BOTH_OR_NEITHER,
  },
  "a page has neither a mistake nor an invisible one": {
    change: (site) => replace(join(site, PAGE), "mistake: any\n", ""),
    message: BOTH_OR_NEITHER,
  },
  "a hidden example isn't caught": {
    change: (site) =>
      publishText(site, "src/examples/lf-line-endings/wrong.ts", PASSES),
    message: "lf-line-endings: Biome doesn't catch the wrong example",
  },
  "one file of a right example fails": {
    change: rewrite(
      "src/examples/no-import-cycles/right/name.ts",
      "export const name = 'Ada'\n"
    ),
    message: "no-import-cycles: Biome rejects the right example (format)",
  },
  "a right example is badly formatted": {
    change: rewrite(RIGHT, "export const name = 'Ada'\n"),
    message:
      "no-any: Biome rejects the right example (format)\nno-any: oxlint + oxfmt rejects the right example (format)\nno-any: ESLint + Prettier rejects the right example (format)",
  },
  "a right example fails in a Toolchain with a Gap": {
    change: rewrite(
      "src/examples/no-enum/right.ts",
      "export const parse = (value: any): string => String(value)\n"
    ),
    message:
      "no-enum: oxlint + oxfmt rejects the right example (typescript/no-explicit-any)",
  },
  "init fails": {
    change: (site) =>
      replace(join(site, "src/lib/init-run.ts"), "--no-install", "--no-such"),
    message: "--no-such",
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
