import { glob, readFile } from "node:fs/promises"
import { join } from "node:path"
import { test } from "node:test"
import { expect } from "@playwright/test"

const SITE = join(import.meta.dirname, "..")
const README = join(SITE, "../../packages/kemptlint/README.md")

const withoutSpaces = (text: string) => text.replaceAll(/\s+/g, "")

test("every code example in the README is on a docs page", async () => {
  const pages: string[] = []
  for await (const file of glob("src/content/docs/docs/*.{md,mdx}", {
    cwd: SITE,
  })) {
    pages.push(withoutSpaces(await readFile(join(SITE, file), "utf8")))
  }
  const readme = await readFile(README, "utf8")
  const examples = [
    ...readme.matchAll(/^ *```\w*\n(?<code>.*?)^ *```$/gms),
  ].map(({ groups }) => groups?.code ?? "")
  expect(examples.length).toBeGreaterThan(0)
  expect(
    examples.filter(
      (code) => !pages.some((page) => page.includes(withoutSpaces(code)))
    )
  ).toEqual([])
})
