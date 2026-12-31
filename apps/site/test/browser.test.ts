import type { Locator, Page } from "@playwright/test"

import { execFileSync } from "node:child_process"
import { readdir } from "node:fs/promises"
import { join, parse } from "node:path"
import { after, describe, test } from "node:test"
import { AxeBuilder } from "@axe-core/playwright"
import { expect } from "@playwright/test"
import manifest from "kemptlint/package.json" with { type: "json" }

import { conventions } from "../../../packages/kemptlint/src/conventions.ts"
import { SECTIONS } from "../../../packages/kemptlint/src/shape.ts"
import { packageDir } from "../src/lib/tools.ts"
import { serve } from "../test-support/browser.ts"
import { publish } from "../test-support/pages.ts"

const LANDING = "/"
const COVERAGE = "/conventions/"
const NO_ANY = "/conventions/no-any/"
const NO_ENUM = "/conventions/no-enum/"
const NO_TS_IGNORE = "/conventions/no-ts-ignore/"
const NO_DEFAULT_EXPORT = "/conventions/no-default-export/"

const NO_IMPORT_CYCLES = "/conventions/no-import-cycles/"
const KEBAB_CASE_FILES = "/conventions/kebab-case-files/"

const GETTING_STARTED = "/docs/getting-started/"
const BIOME = "/docs/biome/"
const OXLINT = "/docs/oxlint-oxfmt/"
const ESLINT = "/docs/eslint-prettier/"
const STANDARDS = "/docs/coding-standards/"
const CLI = "/docs/cli/"
const DOCS = (
  await readdir(join(import.meta.dirname, "../src/content/docs/docs"))
).map((file) => `/docs/${parse(file).name}/`)

const LIGHT = "oklch(0.985 0 0)"
const DARK = "oklch(0.155 0.002 286)"

const LINE_OF_48 = `export const label = "${"x".repeat(25)}"\n`
const LINE_OF_49 = `export const label = "${"x".repeat(26)}"\n`

const site = await serve(async (copy) => {
  await publish(copy, {
    id: "no-ts-ignore",
    mistake: "@ts-ignore",
    right: LINE_OF_49,
    text: "Suppressing an error is a quokka.",
    title: "No `@ts-ignore`",
    wrong: "// @ts-ignore\nexport const answer: string = 42\n",
  })
  await publish(copy, {
    id: "no-default-export",
    mistake: "export default",
    right: LINE_OF_48,
    title: "No default exports, except where a framework needs one",
  })
})

after(() => site[Symbol.asyncDispose]())

describe("the theme button", () => {
  test("cycles through auto, light and dark", async () => {
    await using opened = await site.open({ colorScheme: "dark" })
    const { page } = opened
    await page.goto(NO_ANY)
    const button = page.getByRole("button", { name: "Theme" })
    const body = page.locator("body")
    await expect(button).toHaveAccessibleName("Theme: auto")
    await expect(body).toHaveCSS("background-color", DARK)
    await button.click()
    await expect(button).toHaveAccessibleName("Theme: light")
    await expect(body).toHaveCSS("background-color", LIGHT)
    await button.press("Enter")
    await expect(button).toHaveAccessibleName("Theme: dark")
    await expect(body).toHaveCSS("background-color", DARK)
    await button.press("Space")
    await expect(button).toHaveAccessibleName("Theme: auto")
  })

  test("follows the system on auto", async () => {
    await using opened = await site.open({ colorScheme: "dark" })
    const { page } = opened
    await page.goto(NO_ANY)
    await page.emulateMedia({ colorScheme: "light" })
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
    await page.reload()
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
  })

  test("ignores the system on light, also after a reload", async () => {
    await using opened = await site.open({ colorScheme: "dark" })
    const { page } = opened
    await page.goto(NO_ANY)
    const button = page.getByRole("button", { name: "Theme" })
    await button.click()
    await page.reload()
    await expect(button).toHaveAccessibleName("Theme: light")
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
  })
})

const goBack = async (page: Page) => {
  await page.goBack({ waitUntil: "commit" })
  await expect(page.locator("html[data-left]")).toBeAttached()
}

const ruleOn = (page: Page, rule: string) =>
  page.getByRole("main").getByText(rule, { exact: true })

describe("the Toolchain switcher", () => {
  test("shows only the chosen Toolchain's Rules", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await expect(page.getByRole("radio", { name: "Biome" })).toBeChecked()
    await expect(ruleOn(page, "suspicious/noExplicitAny")).toBeVisible()
    await expect(ruleOn(page, "typescript/no-explicit-any")).toBeHidden()
    await page.getByRole("radio", { name: "oxlint + oxfmt" }).click()
    await expect(ruleOn(page, "typescript/no-explicit-any")).toBeVisible()
    await expect(ruleOn(page, "suspicious/noExplicitAny")).toBeHidden()
  })

  test("works by keyboard, and keeps the choice on another page", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    const eslint = page.getByRole("radio", { name: "ESLint + Prettier" })
    await page.getByRole("radio", { name: "Biome" }).focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("ArrowRight")
    await expect(eslint).toBeChecked()
    await page.goto(NO_TS_IGNORE)
    await expect(eslint).toBeChecked()
    await expect(
      ruleOn(page, "@typescript-eslint/ban-ts-comment")
    ).toBeVisible()
    await expect(ruleOn(page, "suspicious/noTsIgnore")).toBeHidden()
  })
})

test("a Gap shows its reason and Gap line, and no output", async () => {
  await using opened = await site.open()
  const { page } = opened
  await page.goto(NO_ENUM)
  const main = page.getByRole("main")
  await expect(main.getByText("$ biome check")).toBeVisible()
  await expect(main.getByText("Gap", { exact: true })).toBeHidden()
  await page.getByRole("radio", { name: "oxlint + oxfmt" }).click()
  await expect(main.getByText("Gap", { exact: true })).toBeVisible()
  await expect(
    main.getByText("only a JS plugin can, and those are in alpha")
  ).toBeVisible()
  await expect(
    main.getByText(
      "Use a union of string literals or an as const object, never"
    )
  ).toBeVisible()
  await expect(main.locator("samp").filter({ visible: true })).toHaveCount(0)
})

describe("the examples", () => {
  const figures = (page: Page) => page.getByRole("main").getByRole("figure")

  const tops = async (page: Page) => {
    await expect(figures(page)).toHaveCount(2)
    const boxes = await Promise.all([
      figures(page).first().boundingBox(),
      figures(page).last().boundingBox(),
    ])
    return boxes.map((box) => box?.y)
  }

  test("are side by side, without scrolling, up to 48 characters a line", async () => {
    await using opened = await site.open({
      viewport: { height: 900, width: 1440 },
    })
    const { page } = opened
    await page.goto(NO_DEFAULT_EXPORT)
    const [wrong, right] = await tops(page)
    expect(wrong).toBe(right)
    const overflow = await figures(page)
      .last()
      .locator("pre")
      .evaluate((code) => code.scrollWidth - code.clientWidth)
    expect(overflow).toBe(0)
  })

  test("are stacked when a line is longer", async () => {
    await using opened = await site.open({
      viewport: { height: 900, width: 1920 },
    })
    const { page } = opened
    await page.goto(NO_TS_IGNORE)
    const [wrong = 0, right = 0] = await tops(page)
    expect(right).toBeGreaterThan(wrong)
  })

  test("mark the mistake with a wavy line, and nothing else with colour", async () => {
    await using opened = await site.open({ colorScheme: "light" })
    const { page } = opened
    await page.goto(NO_ENUM)
    const wrong = page.getByRole("figure", { name: "Wrong" })
    const mark = wrong.locator("mark")
    await expect(mark).toHaveText("enum Color")
    await expect(mark).toHaveCSS("text-decoration-style", "wavy")
    await expect(mark).toHaveCSS(
      "text-decoration-color",
      "oklch(0.555 0.203 31.3)"
    )
    const colour = await wrong
      .locator("code")
      .evaluate((code) => getComputedStyle(code).color)
    await expect(mark).toHaveCSS("color", colour)
    await expect(mark).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
  })
})

describe("after going back", () => {
  test("a page kept by the browser shows the newest choices", async () => {
    await using opened = await site.open({ colorScheme: "light" })
    const { page } = opened
    await page.goto(NO_ANY)
    await summaryIn(page, "Types").click()
    await page.evaluate(() => {
      document.documentElement.dataset.left = ""
    })
    await page.goto(NO_TS_IGNORE)
    await page.getByRole("radio", { name: "ESLint + Prettier" }).click()
    const theme = page.getByRole("button", { name: "Theme" })
    await theme.click()
    await theme.click()
    await summaryIn(page, "Async").click()
    await expect
      .poll(() => page.evaluate(() => document.getAnimations().length))
      .toBe(0)

    await goBack(page)
    await expect(
      page.getByRole("radio", { name: "ESLint + Prettier" })
    ).toBeChecked()
    await expect(
      ruleOn(page, "@typescript-eslint/no-explicit-any")
    ).toBeVisible()
    await expect(theme).toHaveAccessibleName("Theme: dark")
    await expect(page.locator("body")).toHaveCSS("background-color", DARK)
    await expect(groupIn(page, "Types")).toHaveAttribute("open")
    await expect(groupIn(page, "Async")).toHaveAttribute("open")
  })

  test("the sidebar is where the reader left it", async () => {
    await using opened = await site.open({
      viewport: { height: 400, width: 1200 },
    })
    const { page } = opened
    const pane = page.locator("#starlight__sidebar")
    const link = pane.getByRole("link", { name: "No default exports" })
    await page.goto(NO_DEFAULT_EXPORT)
    await page.evaluate(() => {
      document.documentElement.dataset.left = ""
    })
    await page.goto(NO_ANY)
    const top = await link.evaluate(
      (element: HTMLElement) => element.offsetTop - 100
    )
    const left = await pane.evaluate(async (element, to) => {
      const { promise: ended, resolve: end } = Promise.withResolvers<void>()
      element.addEventListener("scrollend", () => end(), { once: true })
      element.scrollTop = to
      await ended
      return element.scrollTop
    }, top)
    expect(left).toBeGreaterThan(0)
    await goBack(page)
    await expect(link).toBeInViewport({ ratio: 1 })
    expect(await pane.evaluate((element) => element.scrollTop)).toBe(left)
  })

  test("the menu on a phone is closed", async () => {
    await using opened = await site.open({
      isMobile: true,
      viewport: { height: 740, width: 360 },
    })
    const { page } = opened
    await page.goto(NO_ANY)
    await page.evaluate(() => {
      document.documentElement.dataset.left = ""
    })
    await page.getByRole("button", { name: "Menu" }).click()
    await page.getByRole("link", { name: "No @ts-ignore" }).click()
    await expect(page).toHaveURL(NO_TS_IGNORE)
    await goBack(page)
    await expect(summaryIn(page, "Types")).toBeHidden()
    await page.getByRole("radio", { name: "ESLint + Prettier" }).click()
  })

  test("search is closed", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await page.evaluate(() => {
      document.documentElement.dataset.left = ""
    })
    await page.getByRole("button", { name: "Search" }).click()
    const dialog = page.getByRole("dialog", { name: "Search" })
    await page.keyboard.type("ignore")
    await dialog.getByRole("link", { name: "No @ts-ignore" }).click()
    await expect(page).toHaveURL(NO_TS_IGNORE)
    await goBack(page)
    await expect(dialog).toBeHidden()
  })

  test("a page loaded again shows the newest Toolchain", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await page.evaluate(() => {
      open("about:blank")
    })
    await page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link", { name: "No @ts-ignore" })
      .click()
    await page.getByRole("radio", { name: "ESLint + Prettier" }).click()
    await page.goBack()
    await expect(
      page.getByRole("radio", { name: "ESLint + Prettier" })
    ).toBeChecked()
  })
})

const groupIn = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Main" })
    .getByRole("group")
    .filter({ has: page.getByText(name, { exact: true }) })

const summaryIn = (page: Page, name: string) =>
  groupIn(page, name).getByText(name, { exact: true })

describe("the sidebar", () => {
  test("lists every section, and links to the Conventions that have a page", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    const sidebar = page.getByRole("navigation", { name: "Main" })
    await expect(sidebar.getByRole("group")).toHaveCount(12)
    const types = groupIn(page, "Types")
    const links = await sidebar
      .locator('a[href^="/"]')
      .evaluateAll((all) => all.map((link) => link.getAttribute("href") ?? ""))
    expect(links).toEqual(
      expect.arrayContaining([NO_ANY, NO_TS_IGNORE, NO_DEFAULT_EXPORT])
    )
    for (const link of links) {
      expect((await page.request.get(link)).status()).toBe(200)
    }
    await expect(types.getByRole("link", { name: "No any" })).toHaveAttribute(
      "aria-current",
      "page"
    )
    await expect(types.getByText("No enum", { exact: true })).toBeVisible()
    await types.getByRole("link", { name: "No @ts-ignore" }).click()
    await expect(page).toHaveURL(NO_TS_IGNORE)
  })

  test("opens the current page's group, and keeps the others as they were", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await expect(groupIn(page, "Types")).toHaveAttribute("open")
    await expect(groupIn(page, "Async")).not.toHaveAttribute("open")

    await summaryIn(page, "Async").focus()
    await page.keyboard.press("Enter")
    await summaryIn(page, "Types").focus()
    await page.keyboard.press("Space")
    await expect(groupIn(page, "Async")).toHaveAttribute("open")
    await expect(groupIn(page, "Types")).not.toHaveAttribute("open")

    await page.goto(NO_DEFAULT_EXPORT)
    await expect(groupIn(page, "Modules and files")).toHaveAttribute("open")
    await expect(groupIn(page, "Async")).toHaveAttribute("open")
    await expect(groupIn(page, "Types")).not.toHaveAttribute("open")

    await page.goto(NO_ANY)
    await expect(groupIn(page, "Types")).toHaveAttribute("open")
  })
})

const contentsOf = (page: Page) =>
  page.getByRole("navigation", { name: "On this page" })

describe("the site's two parts", () => {
  const PHONE = { height: 740, width: 360 }
  const partLinks = (page: Page) =>
    page.getByRole("navigation", { name: "Site" }).getByRole("link")

  for (const { current, url } of [
    { current: ["Docs"], url: BIOME },
    { current: ["Conventions"], url: COVERAGE },
    { current: ["Conventions"], url: NO_ANY },
    { current: [], url: LANDING },
    { current: [], url: "/404.html" },
  ]) {
    test(`are linked in the header on ${url}, which marks the current one`, async () => {
      await using opened = await site.open()
      const { page } = opened
      await page.goto(url)
      const links = partLinks(page)
      await expect(links).toHaveText(["Docs", "Conventions"])
      await expect(links.and(page.locator("[aria-current=true]"))).toHaveText(
        current
      )
      for (const link of await links.all()) {
        const isCurrent = current.includes(await link.innerText())
        await expect(link).toHaveCSS(
          "text-decoration-line",
          isCurrent ? "underline" : "none"
        )
      }
      await links.first().click()
      await expect(page).toHaveURL(GETTING_STARTED)
      await links.last().click()
      await expect(page).toHaveURL(COVERAGE)
    })
  }

  test("are linked at the top of the menu on a phone", async () => {
    await using opened = await site.open({ isMobile: true, viewport: PHONE })
    const { page } = opened
    await page.goto(BIOME)
    await expect(partLinks(page)).toHaveCount(0)
    await page.getByRole("button", { name: "Menu" }).click()
    const links = page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link")
    await expect(links.nth(0)).toHaveText("Docs")
    await expect(links.nth(0)).toHaveAttribute("aria-current", "true")
    await expect(links.nth(1)).toHaveText("Conventions")
    await expect(links.nth(1)).not.toHaveAttribute("aria-current")
    await links.nth(1).click()
    await expect(page).toHaveURL(COVERAGE)
  })

  test("are linked on a second header row on the landing page on a phone", async () => {
    await using opened = await site.open({ isMobile: true, viewport: PHONE })
    const { page } = opened
    await page.goto(LANDING)
    const header = await page.getByRole("banner").boundingBox()
    const search = await page
      .getByRole("button", { name: "Search" })
      .boundingBox()
    expect(await partLinks(page).count()).toBe(2)
    for (const link of await partLinks(page).all()) {
      const box = await link.boundingBox()
      expect(box?.y).toBeGreaterThanOrEqual(
        (search?.y ?? 0) + (search?.height ?? 0)
      )
      expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
        header?.height ?? 0
      )
    }
  })

  for (const width of [320, 360]) {
    for (const url of [LANDING, "/404.html"]) {
      test(`fit in the header of ${url} at ${width}px, below the other controls`, async () => {
        await using opened = await site.open({
          isMobile: true,
          viewport: { height: 740, width },
        })
        const { page } = opened
        await page.goto(url)
        const banner = page.getByRole("banner")
        const header = await banner.boundingBox()
        const boxes = await Promise.all(
          (await banner.locator("a:visible, button:visible").all()).map(
            (control) => control.boundingBox()
          )
        )
        expect(boxes).toHaveLength(6)
        for (const box of boxes) {
          expect(box?.y).toBeGreaterThanOrEqual(8)
          expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
            (header?.height ?? 0) - 8
          )
        }
      })
    }
  }

  for (const size of ["125%", "200%"]) {
    for (const url of [LANDING, "/404.html"]) {
      test(`stay inside the header of ${url} with text at ${size}`, async () => {
        await using opened = await site.open({
          viewport: { height: 740, width: 360 },
        })
        const { page } = opened
        await page.goto(url)
        await page.addStyleTag({ content: `html { font-size: ${size} }` })
        const banner = page.getByRole("banner")
        const header = await banner.boundingBox()
        for (const control of await banner
          .locator("a:visible, button:visible")
          .all()) {
          const box = await control.boundingBox()
          expect(box?.y).toBeGreaterThanOrEqual(0)
          expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(
            header?.height ?? 0
          )
        }
      })
    }
  }

  test("have their own sidebar, and each remembers its groups", async () => {
    await using opened = await site.open()
    const { page } = opened
    const sidebar = page.getByRole("navigation", { name: "Main" })
    await page.goto(NO_ANY)
    await summaryIn(page, "Async").click()
    await expect(groupIn(page, "Async")).toHaveAttribute("open")

    await page.goto(GETTING_STARTED)
    await expect(sidebar.getByRole("group")).toHaveCount(4)
    await expect(sidebar.getByRole("link")).toHaveText(["Getting started"])
    await expect(sidebar.getByRole("link")).toHaveAttribute(
      "aria-current",
      "page"
    )
    await summaryIn(page, "Toolchains").click()
    await expect(sidebar.getByRole("link")).toHaveText([
      "Getting started",
      "Biome",
      "oxlint + oxfmt",
      "ESLint + Prettier",
    ])

    await page.goto(COVERAGE)
    await expect(groupIn(page, "Async")).toHaveAttribute("open")
    await expect(groupIn(page, "Types")).toHaveAttribute("open")
    await expect(groupIn(page, "Errors")).not.toHaveAttribute("open")

    await page.goto(GETTING_STARTED)
    await expect(groupIn(page, "Toolchains")).toHaveAttribute("open")
  })

  test("list every docs page in the sidebar", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(GETTING_STARTED)
    const links = await page
      .getByRole("navigation", { name: "Main" })
      .locator("details a")
      .evaluateAll((all) => all.map((link) => link.getAttribute("href")))
    expect(links.toSorted()).toEqual(DOCS.toSorted())
  })

  test("remember their own scroll position", async () => {
    await using opened = await site.open({
      viewport: { height: 400, width: 1200 },
    })
    const { page } = opened
    const pane = page.locator("#starlight__sidebar")
    const scrolled = () => pane.evaluate((element) => element.scrollTop)
    await page.goto(COVERAGE)
    await pane.evaluate(async (element) => {
      const { promise: ended, resolve: end } = Promise.withResolvers<void>()
      element.addEventListener("scrollend", () => end(), { once: true })
      element.scrollTop = 60
      await ended
    })
    await page.goto(BIOME)
    expect(await scrolled()).toBe(0)
    await page.goto(COVERAGE)
    expect(await scrolled()).toBe(60)
  })
})

describe("the docs", () => {
  test("have a table of contents, and the Conventions don't", async () => {
    await using opened = await site.open({
      viewport: { height: 900, width: 1280 },
    })
    const { page } = opened
    await page.goto(BIOME)
    await contentsOf(page).getByRole("link", { name: "Arrays" }).click()
    await expect(page).toHaveURL(`${BIOME}#arrays`)
    await expect(page.getByRole("heading", { name: "Arrays" })).toBeInViewport()
    for (const url of DOCS) {
      await page.goto(url)
      await expect(contentsOf(page)).toHaveCount(1)
    }
    for (const url of [COVERAGE, NO_ANY]) {
      await page.goto(url)
      await expect(page.getByText("On this page")).toHaveCount(0)
    }
  })

  test("have code blocks in one colour that a keyboard can scroll", async () => {
    await using opened = await site.open({
      isMobile: true,
      viewport: { height: 740, width: 360 },
    })
    const { page } = opened
    await page.goto(ESLINT)
    const main = page.getByRole("main")
    const colours = await main
      .locator("pre, pre *")
      .evaluateAll((all) =>
        all.map((element) => getComputedStyle(element).color)
      )
    const text = await page
      .locator("body")
      .evaluate((body) => getComputedStyle(body).color)
    expect(new Set(colours)).toEqual(new Set([text]))
    const block = main.locator("pre").first()
    await block.focus()
    await expect(block).toBeFocused()
    await page.keyboard.press("ArrowRight")
    await expect
      .poll(() => block.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0)
  })

  test("have code blocks as large as the code in the text", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(ESLINT)
    const sizeOf = (selector: string) =>
      page
        .getByRole("main")
        .locator(selector)
        .first()
        .evaluate((element) => getComputedStyle(element).fontSize)
    expect(await sizeOf("pre code")).toBe(await sizeOf("p code"))
  })

  test("name the versions kemptlint supports", async () => {
    await using opened = await site.open()
    const { page } = opened
    for (const [url, names] of [
      [BIOME, ["@biomejs/biome"]],
      [OXLINT, ["oxlint", "oxlint-tsgolint", "oxfmt"]],
      [ESLINT, ["eslint", "prettier"]],
    ] as const) {
      await page.goto(url)
      for (const name of names) {
        await expect(
          page
            .getByRole("main")
            .getByText(manifest.peerDependencies[name])
            .first()
        ).toBeVisible()
      }
    }
  })

  test("name every flag that --help lists", async () => {
    const help = execFileSync(
      process.execPath,
      [join(await packageDir("kemptlint"), "dist/cli.js"), "--help"],
      { encoding: "utf8" }
    )
    const flags = new Set(help.match(/--[a-z][\w-]*/g))
    expect(flags).toContain("--toolchain")
    await using opened = await site.open()
    const { page } = opened
    await page.goto(CLI)
    const named = await page
      .getByRole("main")
      .locator("li strong code")
      .allTextContents()
    expect([...flags].filter((flag) => !named.includes(flag))).toEqual([])
  })

  test("quote a Gap line from the Canonical rule list", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(STANDARDS)
    const { line } = conventions["no-enum"].oxlint
    await expect(
      page.getByRole("main").getByText(line.text.replaceAll("`", ""))
    ).toBeVisible()
  })
})

test("a Convention's number is its place in the list, and nothing links to it", async () => {
  await using opened = await site.open()
  const { page } = opened
  const pages = [
    { number: "1.1", section: "Types", url: NO_ANY },
    { number: "1.2", section: "Types", url: NO_TS_IGNORE },
    { number: "2.1", section: "Modules and files", url: NO_DEFAULT_EXPORT },
  ]
  for (const { number, section, url } of pages) {
    await page.goto(url)
    const main = page.getByRole("main")
    await expect(main.getByText(`${number} ${section}`)).toBeVisible()
    await expect(
      page.locator(`[href*="${number}"], [id*="${number}"]`)
    ).toHaveCount(0)
  }
})

describe("search", () => {
  test("loads when it's opened, and finds a page", async () => {
    await using opened = await site.open()
    const { page } = opened
    const loaded: string[] = []
    page.on("request", (request) => {
      if (request.url().includes("/pagefind/")) {
        loaded.push(request.url())
      }
    })
    await page.goto(NO_ANY, { waitUntil: "networkidle" })
    expect(loaded).toEqual([])
    await page.getByRole("button", { name: "Search" }).click()
    const dialog = page.getByRole("dialog", { name: "Search" })
    await expect(dialog.getByRole("searchbox")).toBeFocused()
    await page.keyboard.type("ignore")
    await dialog.getByRole("link", { name: "No @ts-ignore" }).click()
    await expect(page).toHaveURL(NO_TS_IGNORE)
    expect(loaded).not.toEqual([])
  })

  test("finds docs and Conventions together", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(LANDING)
    await page.getByRole("button", { name: "Search" }).click()
    const dialog = page.getByRole("dialog", { name: "Search" })
    await page.keyboard.type("array")
    await expect(
      dialog.getByRole("link", { exact: true, name: "Biome" })
    ).toBeVisible()
    await expect(
      dialog.getByRole("link", { name: "T[], not Array<T>" })
    ).toBeVisible()
  })

  test("says when nothing matches", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.keyboard.type("xyzzy")
    await expect(page.getByRole("status")).toHaveText("Nothing matches “xyzzy”")
  })

  test("says when it can't load, and tries again", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.route(/pagefind\.js/, (route) => route.abort())
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("searchbox").fill("any")
    await expect(page.getByRole("status")).toHaveText("Search couldn’t load")
    await page.unroute(/pagefind\.js/)
    await page.keyboard.type(" type")
    await expect(
      page.getByRole("dialog").getByRole("link", { name: "No any" })
    ).toBeVisible()
  })

  test("says how many pages match", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await expect(page.getByRole("status")).toBeAttached()
    await page.keyboard.type("quokka")
    await expect(page.getByRole("status")).toHaveText("1 result")
  })

  test("finds pages when a new version of the site has replaced a result", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.route(
      /\.pf_fragment/,
      (route) => route.fulfill({ status: 404 }),
      { times: 1 }
    )
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("searchbox").fill("quokka")
    await expect(
      page
        .getByRole("dialog", { name: "Search" })
        .getByRole("link", { name: "No @ts-ignore" })
    ).toBeVisible()
  })

  test("finds pages when part of the index fails to load at first", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.route(/\.pf_index/, (route) => route.abort(), { times: 2 })
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("searchbox").fill("ignore")
    await expect(
      page
        .getByRole("dialog", { name: "Search" })
        .getByRole("link", { name: "No @ts-ignore" })
    ).toBeVisible()
  })

  test("finds pages when a new version of the site has replaced the index", async () => {
    await using opened = await site.open()
    const { page } = opened
    let entries = 0
    await page.route(/pagefind-entry\.json/, async (route) => {
      entries += 1
      await route.continue()
    })
    await page.route(/\.pf_index/, (route) =>
      entries > 1 ? route.continue() : route.fulfill({ status: 404 })
    )
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.getByRole("searchbox").fill("ignore")
    await expect(
      page
        .getByRole("dialog", { name: "Search" })
        .getByRole("link", { name: "No @ts-ignore" })
    ).toBeVisible()
  })

  test("doesn't say that nothing matches when the connection is lost", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.route(/\.pf_index/, async (route) => {
      await page.route(/\/pagefind\//, (other) => other.abort())
      await route.abort()
    })
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.keyboard.type("ignore")
    await expect(page.getByRole("status")).toHaveText("Search couldn’t load")
  })

  test("ignores a failure that comes after the box is cleared", async () => {
    await using opened = await site.open()
    const { page } = opened
    const { promise: cleared, resolve: clear } = Promise.withResolvers<void>()
    await page.route(/pagefind\.js/, async (route) => {
      await cleared
      await route.abort()
    })
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Search" }).click()
    await page.keyboard.type("any")
    await page.getByRole("searchbox").fill("")
    const failed = page.waitForEvent("requestfailed")
    clear()
    await failed
    await page.waitForTimeout(100)
    await expect(page.getByRole("status")).toHaveText("")
  })

  test("opens and closes by keyboard", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    const dialog = page.getByRole("dialog", { name: "Search" })
    await page.keyboard.press("ControlOrMeta+k")
    await expect(dialog.getByRole("searchbox")).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await page.keyboard.press("ControlOrMeta+k")
    await page.keyboard.press("ControlOrMeta+k")
    await expect(dialog).toBeHidden()
  })
})

describe("the search shortcut", () => {
  type Press = { key: string; repeat?: boolean; shiftKey?: boolean }
  const press = (page: Page, init: Press) =>
    page.evaluate((options) => {
      const event = new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ctrlKey: true,
        ...options,
      })
      document.body.dispatchEvent(event)
      return event.defaultPrevented
    }, init)

  test("opens search once while it's held down", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    await press(page, { key: "k" })
    expect(await press(page, { key: "k", repeat: true })).toBe(true)
    await expect(page.getByRole("dialog", { name: "Search" })).toBeVisible()
  })

  test("works with Caps Lock on, and leaves Shift to the browser", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(NO_ANY)
    const dialog = page.getByRole("dialog", { name: "Search" })
    expect(await press(page, { key: "K", shiftKey: true })).toBe(false)
    await expect(dialog).toBeHidden()
    expect(await press(page, { key: "K" })).toBe(true)
    await expect(dialog).toBeVisible()
  })
})

test("the search box shows that it has focus in forced colours", async () => {
  await using opened = await site.open({ forcedColors: "active" })
  const { page } = opened
  await page.goto(NO_ANY)
  await page.getByRole("button", { name: "Search" }).click()
  const box = page.getByRole("searchbox")
  await expect(box).toBeFocused()
  await expect(box).toHaveCSS("outline-style", "solid")
  await page.keyboard.press("Tab")
  await expect(box).toHaveCSS("outline-style", "none")
})

describe("without JavaScript", () => {
  test("shows the Rationale and every Toolchain's Rules, and hides the controls", async () => {
    await using opened = await site.open({ javaScriptEnabled: false })
    const { page } = opened
    await page.goto(NO_ANY)
    const main = page.getByRole("main")
    await expect(main.getByText("switches the type checker off")).toBeVisible()
    for (const [toolchain, rule] of [
      ["Biome", "suspicious/noExplicitAny"],
      ["oxlint + oxfmt", "typescript/no-explicit-any"],
      ["ESLint + Prettier", "@typescript-eslint/no-explicit-any"],
    ] as const) {
      await expect(main.getByRole("heading", { name: toolchain })).toBeVisible()
      await expect(ruleOn(page, rule)).toBeVisible()
    }
    await expect(page.getByRole("radio")).toHaveCount(0)
    await expect(page.getByRole("button")).toHaveCount(0)
  })

  test("shows the examples, every Toolchain's output and the Gap", async () => {
    await using opened = await site.open({ javaScriptEnabled: false })
    const { page } = opened
    await page.goto(NO_ENUM)
    const main = page.getByRole("main")
    await expect(main.getByRole("figure", { name: "Wrong" })).toBeVisible()
    await expect(main.getByRole("figure", { name: "Right" })).toBeVisible()
    await expect(main.getByText("Gap", { exact: true })).toBeVisible()
    await expect(main.getByText("$ biome check")).toBeVisible()
    await expect(main.getByText("$ eslint")).toBeVisible()
  })

  test("opens the menu on a phone", async () => {
    await using opened = await site.open({
      isMobile: true,
      javaScriptEnabled: false,
      viewport: { height: 740, width: 320 },
    })
    const { page } = opened
    await page.goto(NO_ANY)
    await page.getByRole("button", { name: "Menu" }).click()
    await expect(
      page.getByRole("link", { name: "No @ts-ignore" })
    ).toBeVisible()
    await expect(page.getByRole("link", { name: "GitHub" })).toBeVisible()
  })

  test("follows the system's theme", async () => {
    await using opened = await site.open({
      colorScheme: "light",
      javaScriptEnabled: false,
    })
    const { page } = opened
    await page.goto(NO_ANY)
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
    await page.emulateMedia({ colorScheme: "dark" })
    await expect(page.locator("body")).toHaveCSS("background-color", DARK)
  })
})

for (const url of [LANDING, NO_ANY]) {
  test(`the header on ${url} stays in view, and is solid when the system asks for less transparency`, async () => {
    await using opened = await site.open({
      colorScheme: "light",
      viewport: { height: 300, width: 1280 },
    })
    const { page } = opened
    await page.goto(url)
    await page.mouse.wheel(0, 200)
    const header = page.getByRole("banner")
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
    await expect(header).toBeInViewport({ ratio: 1 })
    await expect(header).toHaveCSS("backdrop-filter", /blur/)
    const devtools = await page.context().newCDPSession(page)
    await devtools.send("Emulation.setEmulatedMedia", {
      features: [
        { name: "prefers-color-scheme", value: "light" },
        { name: "prefers-reduced-transparency", value: "reduce" },
      ],
    })
    await expect(header).toHaveCSS("backdrop-filter", "none")
    await expect(header).toHaveCSS("background-color", LIGHT)
  })
}

test("the switcher marks the saved Toolchain before the page's scripts load", async () => {
  await using opened = await site.open()
  const { page } = opened
  await page.addInitScript(() => {
    localStorage.setItem("kemptlint-toolchain", "eslint")
    document.addEventListener(
      "readystatechange",
      () => {
        const chosen = document.querySelector("input[type=radio]:checked")
        document.documentElement.dataset.early =
          chosen?.getAttribute("value") ?? ""
      },
      { once: true }
    )
  })
  await page.goto(NO_ANY)
  await expect(page.locator("html")).toHaveAttribute("data-early", "eslint")
})

test("a Toolchain chosen before the page's scripts run is shown and saved", async () => {
  await using opened = await site.open()
  const { page } = opened
  await page.addInitScript((first) => {
    document.addEventListener(
      "readystatechange",
      () => {
        if (location.pathname === first) {
          document
            .querySelector<HTMLInputElement>("input[value=eslint]")
            ?.click()
        }
      },
      { once: true }
    )
  }, NO_ANY)
  await page.goto(NO_ANY)
  const rule = ruleOn(page, "@typescript-eslint/no-explicit-any")
  await expect(rule).toBeVisible()
  await page.goto(NO_TS_IGNORE)
  await expect(
    page.getByRole("radio", { name: "ESLint + Prettier" })
  ).toBeChecked()
})

test("a row's heading lines up with its content", async () => {
  await using opened = await site.open()
  const { page } = opened
  await page.goto(NO_ANY)
  const heading = await page
    .getByRole("heading", { name: "Enforcement" })
    .boundingBox()
  const content = await page
    .getByRole("group", { name: "Toolchain" })
    .boundingBox()
  expect(content?.y).toBe(heading?.y)
})

describe("the sidebar's scroll position", () => {
  const open = () => site.open({ viewport: { height: 500, width: 1200 } })
  const paneOf = (page: Page) => page.locator("#starlight__sidebar")
  const scrollOf = (page: Page) =>
    paneOf(page).evaluate((pane) => pane.scrollTop)

  test("stays the same on the next page", async () => {
    await using opened = await open()
    const { page } = opened
    await page.goto(NO_ANY)
    await paneOf(page).evaluate((pane) => {
      pane.scrollTop = 60
    })
    await page.goto(NO_TS_IGNORE)
    expect(await scrollOf(page)).toBe(60)
  })

  test("shows the current page when the menu opens on a phone", async () => {
    await using opened = await site.open({
      isMobile: true,
      viewport: { height: 400, width: 360 },
    })
    const { page } = opened
    await page.goto(NO_ANY)
    await page.goto(NO_DEFAULT_EXPORT)
    await page.getByRole("button", { name: "Menu" }).click()
    await expect(
      paneOf(page).getByRole("link", { name: "No default exports" })
    ).toBeInViewport({ ratio: 1 })
  })

  const scrollTo = (page: Page, to: number) =>
    paneOf(page).evaluate(async (pane, top) => {
      const { promise: ended, resolve: end } = Promise.withResolvers<void>()
      pane.addEventListener("scrollend", () => end(), { once: true })
      pane.scrollTop = top
      await ended
    }, to)

  test("is kept while the menu is closed on a phone", async () => {
    await using opened = await site.open({
      isMobile: true,
      viewport: { height: 400, width: 360 },
    })
    const { page } = opened
    await page.goto(NO_ANY)
    const menu = page.getByRole("button", { name: "Menu" })
    await menu.click()
    await scrollTo(page, 30)
    await menu.click()
    await expect(summaryIn(page, "Types")).toBeHidden()
    await page.goto(NO_TS_IGNORE)
    await menu.click()
    await expect.poll(() => scrollOf(page)).toBe(30)
  })

  test("is kept when the current page's section is closed", async () => {
    await using opened = await site.open({
      isMobile: true,
      viewport: { height: 400, width: 360 },
    })
    const { page } = opened
    await page.goto(NO_ANY)
    const menu = page.getByRole("button", { name: "Menu" })
    await menu.click()
    await summaryIn(page, "Types").click()
    await expect
      .poll(() => page.evaluate(() => document.getAnimations().length))
      .toBe(0)
    await scrollTo(page, 90)
    await menu.click()
    await expect(summaryIn(page, "Types")).toBeHidden()
    await paneOf(page).evaluate((pane) => {
      pane.addEventListener("toggle", () => {
        document.documentElement.dataset.opened = String(pane.scrollTop)
      })
    })
    await menu.click()
    await expect(page.locator("html")).toHaveAttribute("data-opened", "90")
  })

  test("moves when the current page would be cut off", async () => {
    await using opened = await open()
    const { page } = opened
    await page.goto(NO_TS_IGNORE)
    const link = paneOf(page).getByRole("link", { name: "No any" })
    const bottom = await link.evaluate(
      (element) => element.getBoundingClientRect().bottom
    )
    await page.setViewportSize({ height: Math.floor(bottom) - 5, width: 1200 })
    await paneOf(page).evaluate((pane) => {
      pane.scrollTop = 0
    })
    await page.goto(NO_ANY)
    await expect(link).toBeInViewport({ ratio: 1 })
  })

  test("stays the same when the page is loaded again", async () => {
    await using opened = await open()
    const { page } = opened
    await page.goto(NO_ANY)
    await scrollTo(page, 200)
    await page.reload()
    expect(await scrollOf(page)).toBe(200)
  })

  test("is kept when the menu closes before the scrolling has ended", async () => {
    await using opened = await site.open({
      isMobile: true,
      viewport: { height: 400, width: 360 },
    })
    const { page } = opened
    await page.addInitScript(() => {
      addEventListener(
        "scrollend",
        (event) => event.stopImmediatePropagation(),
        true
      )
    })
    await page.goto(NO_ANY)
    const menu = page.getByRole("button", { name: "Menu" })
    await paneOf(page).evaluate((pane) => {
      pane.addEventListener("toggle", () => {
        document.documentElement.dataset.opened = String(pane.scrollTop)
      })
    })
    await menu.click()
    await expect(page.locator("html")).toHaveAttribute("data-opened", "0")
    await paneOf(page).evaluate((pane) => {
      pane.scrollTop = 200
    })
    await menu.click()
    await expect(summaryIn(page, "Types")).toBeHidden()
    await menu.click()
    await expect(page.locator("html")).toHaveAttribute("data-opened", "200")
  })
})

test("the focus ring on a sidebar link is drawn where it can't be cut off", async () => {
  await using opened = await site.open()
  const { page } = opened
  await page.goto(NO_ANY)
  await summaryIn(page, "Types").focus()
  await page.keyboard.press("Tab")
  const link = page.getByRole("link", { name: "No any" })
  await expect(link).toBeFocused()
  await expect(link).toHaveCSS("outline-offset", "-2px")
})

test("prints in light colours, whatever the theme", async () => {
  await using opened = await site.open({ colorScheme: "dark" })
  const { page } = opened
  await page.goto(NO_ANY)
  await page.emulateMedia({ media: "print" })
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
})

test("prints the chosen Toolchain's name, and no controls", async () => {
  await using opened = await site.open()
  const { page } = opened
  await page.goto(NO_ANY)
  const name = page.getByRole("heading", { name: "Biome" })
  const controls = [
    page.getByRole("button", { name: "Search" }),
    page.getByRole("link", { name: "GitHub" }),
    page.getByRole("button", { name: "Theme" }),
    page.getByRole("radio", { name: "Biome" }),
  ]
  await expect(name).toBeHidden()
  for (const control of controls) {
    await expect(control).toBeVisible()
  }

  await page.emulateMedia({ media: "print" })
  await expect(page.getByRole("link", { name: "kemptlint" })).toBeVisible()
  await expect(name).toBeVisible()
  await expect(ruleOn(page, "suspicious/noExplicitAny")).toBeVisible()
  await expect(ruleOn(page, "@typescript-eslint/no-explicit-any")).toBeHidden()
  for (const control of controls) {
    await expect(control).toBeHidden()
  }
})

test("the chosen Toolchain and the current page stand out in forced colours", async () => {
  await using opened = await site.open({ forcedColors: "active" })
  const { page } = opened
  await page.goto(NO_ANY)
  const borderOf = (locator: Locator, side: string) =>
    locator.evaluate(
      (element, property) =>
        getComputedStyle(element).getPropertyValue(property),
      `border-${side}-color`
    )
  const option = (name: string) => page.locator("label", { hasText: name })
  expect(await borderOf(option("Biome"), "bottom")).not.toBe(
    await borderOf(option("ESLint"), "bottom")
  )
  const types = groupIn(page, "Types")
  expect(await borderOf(types.getByRole("link").first(), "left")).not.toBe(
    await borderOf(types.getByRole("link").nth(1), "left")
  )
})

test("nothing moves when the system asks for less motion", async () => {
  await using opened = await site.open({ reducedMotion: "reduce" })
  const { page } = opened
  await page.goto(NO_ANY)
  const devtools = await page.context().newCDPSession(page)
  await devtools.send("Animation.enable")
  await devtools.send("Animation.setPlaybackRate", { playbackRate: 0.01 })
  const running = () => page.evaluate(() => document.getAnimations().length)
  await summaryIn(page, "Async").click()
  expect(await running()).toBe(0)
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await summaryIn(page, "Errors").click()
  expect(await running()).toBeGreaterThan(0)
})

test("every font comes from the site, with its licence, and only the first ones seen are preloaded", async () => {
  await using opened = await site.open()
  const { page } = opened
  const hosts = new Set<string>()
  page.on("request", (request) => hosts.add(new URL(request.url()).host))
  await page.goto(NO_ANY, { waitUntil: "networkidle" })
  expect(hosts.size).toBe(1)
  const loaded = await page.evaluate(() =>
    [...document.fonts]
      .filter(({ status }) => status === "loaded")
      .filter(({ family }) => !family.includes("fallback"))
      .map(({ family }) => family.replaceAll('"', "").replace(/-\w+$/, ""))
  )
  expect(new Set(loaded)).toEqual(
    new Set(["Libre Caslon Condensed", "Libre Caslon Text", "Commit Mono"])
  )
  await expect(page.locator('link[rel="preload"][as="font"]')).toHaveCount(3)
  for (const font of [
    "commit-mono",
    "libre-caslon-condensed",
    "libre-caslon-text",
  ]) {
    const licence = await page.request.get(`/fonts/${font}-LICENSE.txt`)
    expect(await licence.text()).toMatch(
      /Copyright[\s\S]*SIL Open Font License/i
    )
  }
})

test("every control in the header can be used at 320px wide", async () => {
  await using opened = await site.open({
    colorScheme: "dark",
    isMobile: true,
    viewport: { height: 740, width: 320 },
  })
  const { page } = opened
  await page.goto(NO_ANY)
  const theme = page.getByRole("button", { name: "Theme" })
  await theme.click()
  await expect(theme).toHaveAccessibleName("Theme: light")
  await page.getByRole("button", { name: "Search" }).click()
  await page.getByRole("button", { name: "Close" }).click()
  await page.getByRole("button", { name: "Menu" }).click()
  await expect(page.getByRole("link", { name: "GitHub" })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  )
})

test("the text is at least as wide on a small tablet as on a phone", async () => {
  await using opened = await site.open({
    viewport: { height: 1000, width: 800 },
  })
  const { page } = opened
  await page.goto(NO_ANY)
  const text = await page
    .getByText("switches the type checker off")
    .boundingBox()
  expect(text?.width).toBeGreaterThan(320)
})

test("nothing scrolls sideways at 360px wide", async () => {
  await using opened = await site.open({
    isMobile: true,
    viewport: { height: 740, width: 360 },
  })
  const { page } = opened
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  for (const url of [
    LANDING,
    COVERAGE,
    NO_ANY,
    NO_ENUM,
    NO_TS_IGNORE,
    NO_DEFAULT_EXPORT,
    NO_IMPORT_CYCLES,
    KEBAB_CASE_FILES,
    ...DOCS,
    "/404.html",
  ]) {
    await page.goto(url)
    expect(await width()).toBe(360)
  }
})

test("the landing page doesn't scroll sideways at 320px wide", async () => {
  await using opened = await site.open({
    isMobile: true,
    viewport: { height: 740, width: 320 },
  })
  const { page } = opened
  await page.goto(LANDING)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  )
})

const violationsOn = async (page: Page) => {
  const axe = new AxeBuilder({ page }).options({
    rules: { "target-size": { enabled: true } },
  })
  return (await axe.analyze()).violations
}

describe("automated accessibility checks pass", () => {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`on a page and with search open, in ${colorScheme}`, async () => {
      await using opened = await site.open({ colorScheme })
      const { page } = opened
      await page.goto(NO_ANY)
      expect(await violationsOn(page)).toEqual([])
      await page.getByRole("button", { name: "Search" }).click()
      await page.keyboard.type("any")
      await expect(page.getByRole("dialog").getByRole("link")).not.toHaveCount(
        0
      )
      expect(await violationsOn(page)).toEqual([])
    })

    test(`on a page with a Gap, in ${colorScheme}`, async () => {
      await using opened = await site.open({ colorScheme })
      const { page } = opened
      await page.goto(NO_ENUM)
      expect(await violationsOn(page)).toEqual([])
      await page.getByRole("radio", { name: "oxlint + oxfmt" }).click()
      expect(await violationsOn(page)).toEqual([])
    })

    test(`on pages that name their files, in ${colorScheme}`, async () => {
      await using opened = await site.open({ colorScheme })
      const { page } = opened
      for (const url of [NO_IMPORT_CYCLES, KEBAB_CASE_FILES]) {
        await page.goto(url)
        expect(await violationsOn(page)).toEqual([])
      }
    })

    for (const width of [1280, 360]) {
      test(`on the landing page at ${width}px, in ${colorScheme}`, async () => {
        await using opened = await site.open({
          colorScheme,
          viewport: { height: 740, width },
        })
        const { page } = opened
        await page.goto(LANDING)
        expect(await violationsOn(page)).toEqual([])
      })
    }

    for (const width of [1280, 360]) {
      test(`on the docs at ${width}px, in ${colorScheme}`, async () => {
        await using opened = await site.open({
          colorScheme,
          viewport: { height: 740, width },
        })
        const { page } = opened
        for (const url of DOCS) {
          await page.goto(url)
          expect(await violationsOn(page)).toEqual([])
        }
      })
    }

    test(`on a phone with a docs page's contents or menu open, in ${colorScheme}`, async () => {
      await using opened = await site.open({
        colorScheme,
        viewport: { height: 740, width: 360 },
      })
      const { page } = opened
      await page.goto(BIOME)
      await page.getByText("On this page").filter({ visible: true }).click()
      await expect(
        contentsOf(page).getByRole("link", { name: "Arrays" })
      ).toBeVisible()
      expect(await violationsOn(page)).toEqual([])
      await page.keyboard.press("Escape")
      await page.getByRole("button", { name: "Menu" }).click()
      await expect(summaryIn(page, "Toolchains")).toBeVisible()
      expect(await violationsOn(page)).toEqual([])
    })

    test(`on a phone, and with its menu open, in ${colorScheme}`, async () => {
      await using opened = await site.open({
        colorScheme,
        viewport: { height: 740, width: 360 },
      })
      const { page } = opened
      await page.goto(NO_ANY)
      expect(await violationsOn(page)).toEqual([])
      await page.getByRole("button", { name: "Menu" }).click()
      await expect(summaryIn(page, "Types")).toBeVisible()
      expect(await violationsOn(page)).toEqual([])
    })
  }
})

describe("the landing page", () => {
  const PITCH =
    /^One person.s lint and format conventions for TypeScript and React, held to the same tests in Biome, oxlint \+ oxfmt or ESLint \+ Prettier\.$/
  const COMMAND = "npx kemptlint init"
  const titles = Object.values(conventions).map(({ title }) =>
    title.replaceAll("`", "")
  )

  const listed = (page: Page, name: string) =>
    page
      .getByRole("listitem")
      .filter({ has: page.getByText(name, { exact: true }) })

  test("has its sections in order, with the pitch and calculated totals", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(LANDING)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "No any. No enum. No var."
    )
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "No any",
      "Every convention comes with a file that breaks it.",
      `All ${titles.length} of them.`,
      "One command, and it asks before it deletes.",
      /^Yours may differ\. That.s fine\.$/,
    ])
    const main = page.getByRole("main")
    await expect(main.getByText(`And ${titles.length - 3} more.`)).toBeVisible()
    await expect(main.getByText(PITCH)).toBeVisible()
    await expect(main.getByText(COMMAND, { exact: true })).toHaveCount(2)
    await expect(main).not.toContainText(/\bgaps?\b/i)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      PITCH
    )
    await expect(page).toHaveTitle(
      "kemptlint: lint and format conventions for TypeScript and React"
    )
  })

  test("shows the same Convention as its own page, with a switcher that works", async () => {
    await using opened = await site.open()
    const { page } = opened
    const shown = async () => {
      const main = page.getByRole("main")
      return {
        examples: await main.getByRole("figure").allTextContents(),
        outputs: (await main.locator("samp").allTextContents()).slice(0, 3),
        rationale: await main
          .getByText("switches the type checker off")
          .textContent(),
      }
    }
    await page.goto(NO_ANY)
    const own = await shown()
    expect(own.outputs).toHaveLength(3)
    await page.goto(LANDING)
    expect(await shown()).toEqual(own)
    await expect(ruleOn(page, "suspicious/noExplicitAny")).toBeVisible()
    await page.getByRole("radio", { name: "ESLint + Prettier" }).click()
    await expect(
      ruleOn(page, "@typescript-eslint/no-explicit-any")
    ).toBeVisible()
    await expect(ruleOn(page, "suspicious/noExplicitAny")).toBeHidden()
    await page
      .getByRole("heading", { level: 2 })
      .getByRole("link", { name: "No any" })
      .click()
    await expect(page).toHaveURL(NO_ANY)
    await expect(
      page.getByRole("radio", { name: "ESLint + Prettier" })
    ).toBeChecked()
  })

  test("lists every Convention by section, and links to the ones with a page", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(COVERAGE)
    const published = await page
      .getByRole("main")
      .getByRole("table")
      .getByRole("link")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
    await page.goto(LANDING)
    const main = page.getByRole("main")
    const items = main.getByRole("listitem")
    await expect(items).toHaveCount(titles.length)
    const shown = await items.evaluateAll((all) =>
      all.map((item) => item.textContent?.trim().replace(/^[\d.]+\s+/, ""))
    )
    expect(shown.toSorted()).toEqual(titles.toSorted())
    expect(
      await items
        .getByRole("link")
        .evaluateAll((links) => links.map((link) => link.getAttribute("href")))
    ).toEqual(published.filter((href) => href?.startsWith("/conventions/")))
    await expect(listed(page, "No enum")).toHaveText(/^\s*1\.7\s+No enum\s*$/)
    await expect(listed(page, "No enum").getByRole("link")).toHaveAttribute(
      "href",
      NO_ENUM
    )
    await expect(listed(page, "No var").getByRole("link")).toHaveCount(0)
    await expect(
      main.getByRole("heading", { level: 3, name: "1 Types" })
    ).toBeVisible()
    await main
      .getByRole("link", { name: "See how each toolchain covers them" })
      .click()
    await expect(page).toHaveURL(COVERAGE)
  })

  test("numbers and groups the index as in the list", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(LANDING)
    const shown = await page
      .getByRole("main")
      .getByRole("list")
      .evaluateAll((lists) =>
        lists.map((list) =>
          [list.previousElementSibling, ...list.children].map((element) =>
            element?.textContent?.trim().replace(/\s+/g, " ")
          )
        )
      )
    const grouped = Map.groupBy(
      Object.values(conventions),
      ({ section }) => section
    )
    expect(shown).toEqual(
      SECTIONS.map((name, index) => [
        `${index + 1} ${name}`,
        ...(grouped.get(name) ?? []).map(
          ({ title }, place) =>
            `${index + 1}.${place + 1} ${title.replaceAll("`", "")}`
        ),
      ])
    )
    await expect(
      page.getByRole("main").getByText("1.1", { exact: true })
    ).toHaveCount(2)
  })

  test("has a wide margin column on a wide screen", async () => {
    await using opened = await site.open({
      viewport: { height: 900, width: 1440 },
    })
    const { page } = opened
    await page.goto(LANDING)
    const main = page.getByRole("main")
    for (const [label, content] of [
      ["1.1", "No any"],
      ["Proof", "Every convention comes with"],
      ["Enforcement", "Covered by"],
    ] as const) {
      const [margin, text] = await Promise.all([
        main.getByText(label, { exact: true }).first().boundingBox(),
        main
          .getByText(content)
          .filter({ visible: true })
          .and(main.locator(":not(h1)"))
          .first()
          .boundingBox(),
      ])
      expect((text?.x ?? 0) - (margin?.x ?? 0)).toBeGreaterThan(300)
    }
  })

  test("prints the command without its button", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(LANDING)
    await page.emulateMedia({ media: "print" })
    await expect(page.getByText(COMMAND, { exact: true }).first()).toBeVisible()
    await expect(page.getByRole("button", { name: "Copy" })).toHaveCount(0)
  })

  test("shows what init printed", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(LANDING)
    const main = page.getByRole("main")
    await expect(
      main.getByText(
        "$ npx kemptlint init --toolchain oxlint --replace --no-install"
      )
    ).toBeVisible()
    const output = main.locator("samp").last()
    await expect(output).toContainText("Deleted eslint.config.js.")
    await expect(output).toContainText("Wrote oxlint.config.ts.")
    await expect(output).not.toContainText("kemptlint-init-run")
  })

  test("copies the command with either button, also by keyboard", async () => {
    await using opened = await site.open({
      permissions: ["clipboard-read", "clipboard-write"],
    })
    const { page } = opened
    await page.goto(LANDING)
    const buttons = page.getByRole("button", { exact: true, name: "Copy" })
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText())
    await expect(buttons).toHaveCount(2)
    for (const [index, copy] of [
      (button: Locator) => button.click(),
      (button: Locator) => button.press("Enter"),
    ].entries()) {
      await page.evaluate(() => navigator.clipboard.writeText("something else"))
      const button = buttons.nth(index)
      const status = page.getByRole("main").getByRole("status").nth(index)
      const icon = button.locator("path").filter({ visible: true })
      await expect(icon).toHaveCount(1)
      const before = await icon.getAttribute("d")
      await expect(status).toHaveText("")
      await copy(button)
      await expect(status).toHaveText("Copied")
      await expect(icon).toHaveCount(1)
      await expect(icon).not.toHaveAttribute("d", before ?? "")
      expect(await clipboard()).toBe(COMMAND)
      await expect(status).toHaveText("")
      await expect(icon).toHaveAttribute("d", before ?? "")
    }
  })

  test("copies the command on a docs page, with the message clear of the text", async () => {
    await using opened = await site.open({
      isMobile: true,
      permissions: ["clipboard-read", "clipboard-write"],
      viewport: { height: 740, width: 320 },
    })
    const { page } = opened
    await page.goto(GETTING_STARTED)
    await page.getByRole("button", { exact: true, name: "Copy" }).click()
    const status = page.getByRole("main").getByRole("status")
    await expect(status).toHaveText("Copied")
    const message = await status.boundingBox()
    const text = await page
      .getByText("asks which Toolchain you want")
      .boundingBox()
    expect((message?.y ?? 0) + (message?.height ?? 0)).toBeLessThanOrEqual(
      text?.y ?? 0
    )
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      COMMAND
    )
  })

  test("says when the command can't be copied", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.addInitScript(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error("refused"))
    })
    await page.goto(LANDING)
    const button = page.getByRole("button", { name: "Copy" }).first()
    const icon = button.locator("path").filter({ visible: true })
    const before = await icon.getAttribute("d")
    await button.click()
    await expect(page.getByRole("main").getByRole("status").first()).toHaveText(
      "Couldn't copy"
    )
    expect(await icon.getAttribute("d")).toBe(before)
  })

  test("loads only what it uses", async () => {
    await using opened = await site.open()
    const { page } = opened
    const requested: URL[] = []
    page.on("request", (request) => requested.push(new URL(request.url())))
    await page.goto(LANDING, { waitUntil: "networkidle" })
    expect(new Set(requested.map(({ host }) => host)).size).toBe(1)
    const paths = requested.map(({ pathname }) => pathname)
    expect(paths.filter((path) => /pagefind|toc|TableOf/.test(path))).toEqual(
      []
    )
    const fonts = await page.evaluate(() =>
      [...document.fonts]
        .filter(({ family }) => !family.includes("fallback"))
        .map(({ status }) => status)
    )
    expect(fonts).toHaveLength(6)
    expect(new Set(fonts)).toEqual(new Set(["loaded"]))
    const starlightStyles = await page.evaluate(() =>
      [...document.styleSheets]
        .flatMap(({ cssRules }) => [...cssRules])
        .filter(({ cssText }) => /@layer starlight|--sl-/.test(cssText))
        .map(({ cssText }) => cssText.slice(0, 80))
    )
    expect(starlightStyles).toEqual([])
  })

  test("restores the theme and Toolchain before its scripts load", async () => {
    await using opened = await site.open({ colorScheme: "dark" })
    const { page } = opened
    await page.addInitScript(() => {
      localStorage.setItem("kemptlint-toolchain", "eslint")
      localStorage.setItem("starlight-theme", "light")
      document.addEventListener(
        "readystatechange",
        () => {
          const { theme, toolchain } = document.documentElement.dataset
          document.documentElement.dataset.early = `${theme} ${toolchain}`
        },
        { once: true }
      )
    })
    await page.goto(LANDING)
    await expect(page.locator("html")).toHaveAttribute(
      "data-early",
      "light eslint"
    )
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
  })

  test("is readable without JavaScript, and shows no dead button", async () => {
    await using opened = await site.open({
      colorScheme: "light",
      javaScriptEnabled: false,
    })
    const { page } = opened
    await page.goto(LANDING)
    await expect(page.locator("body")).toHaveCSS("background-color", LIGHT)
    await expect(page.getByRole("button")).toHaveCount(0)
    await expect(page.getByRole("radio")).toHaveCount(0)
    for (const name of ["Biome", "oxlint + oxfmt", "ESLint + Prettier"]) {
      await expect(page.getByRole("heading", { level: 4, name })).toBeVisible()
    }
    await expect(page.getByText(COMMAND, { exact: true })).toHaveCount(2)
  })

  test("lets a keyboard user skip the header, which stays in view", async () => {
    await using opened = await site.open()
    const { page } = opened
    await page.goto(LANDING)
    await page.keyboard.press("Tab")
    const skip = page.getByRole("link", { name: "Skip to content" })
    await expect(skip).toBeFocused()
    await skip.press("Enter")
    await page.keyboard.press("Tab")
    await expect(
      page.getByRole("button", { name: "Copy" }).first()
    ).toBeFocused()
    await page.mouse.wheel(0, 1000)
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
    await expect(page.getByRole("banner")).toBeInViewport({ ratio: 1 })
  })
})

describe("the Coverage table", () => {
  type Toolchain = "biome" | "eslint" | "oxlint"
  type Listed = { section: string; title: string } & Record<
    Toolchain,
    {
      format?: object
      gap?: string
      lint?: object
      notes?: readonly string[]
    }
  >

  const list = Object.entries<Listed>(conventions)
  const total = list.length
  const plain = (text: string) => text.replaceAll("`", "")
  const titles = (kept: (convention: Listed, id: string) => boolean) =>
    list
      .filter(([id, convention]) => kept(convention, id))
      .map(([, { title }]) => plain(title))
  const gapsIn = (...toolchains: Toolchain[]) =>
    titles((convention) =>
      toolchains.some((toolchain) => convention[toolchain].gap !== undefined)
    )

  const PHONE = { height: 740, width: 360 }
  const WIDE = { height: 900, width: 1280 }

  const table = (page: Page) => page.getByRole("table", { name: "Coverage" })
  const rows = (page: Page) =>
    table(page).locator('th[scope="row"]').filter({ visible: true })
  const sectionsOf = (page: Page) =>
    table(page).locator('th[scope="rowgroup"]').filter({ visible: true })
  const headings = (page: Page) =>
    table(page).locator("thead th").filter({ visible: true })
  const filter = (page: Page) => page.getByRole("searchbox", { name: "Filter" })
  const gapsOnly = (page: Page) =>
    page.getByRole("checkbox", { name: "Gaps only" })
  const status = (page: Page) => page.getByRole("main").getByRole("status")

  const namesInCells = (page: Page) =>
    table(page)
      .locator("td")
      .getByText(/^(Biome|oxlint \+ oxfmt|ESLint \+ Prettier)$/)
      .filter({ visible: true })

  const overflowOf = (page: Page) =>
    page.evaluate(() => {
      const { clientWidth, scrollWidth } = document.documentElement
      return scrollWidth - clientWidth
    })

  test("matches the Canonical rule list", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    const shown = await table(page).evaluate((element) => {
      const textOf = (node: Element | null | undefined) =>
        (node?.textContent ?? "").replace(/\s+/g, " ").trim()
      return [...element.querySelectorAll("tbody")].flatMap((body) => {
        const section = textOf(body.querySelector('th[scope="rowgroup"]'))
        return [...body.querySelectorAll('tr:has(th[scope="row"])')].map(
          (row) => ({
            cells: [...row.querySelectorAll("td")].map((cell) => {
              const bold = textOf(cell.querySelector("strong"))
              const notes = [...cell.querySelectorAll("a")].map((link) =>
                textOf(document.querySelector(link.getAttribute("href") ?? ""))
              )
              const state = textOf(cell.lastElementChild)
              return { bold, notes, state }
            }),
            section,
            title: textOf(row.querySelector("th")),
          })
        )
      })
    })
    const numbers = [
      ...new Set(
        list.flatMap(([, { biome, eslint, oxlint }]) =>
          [biome, oxlint, eslint].flatMap(({ notes = [] }) => notes)
        )
      ),
    ]
    const expected = list.map(
      ([, { biome, eslint, oxlint, section, title }]) => ({
        cells: [biome, oxlint, eslint].map(({ gap, notes = [] }) => ({
          bold: gap === undefined ? "" : "Gap",
          notes: notes.map(plain),
          state:
            gap === undefined
              ? [
                  "Covered",
                  ...notes.map((note) => `Note ${numbers.indexOf(note) + 1}`),
                ].join(" ")
              : `Gap: ${plain(gap)}`,
        })),
        section,
        title: plain(title),
      })
    )
    expect(shown).toEqual(expected)
    await expect(headings(page)).toHaveText([
      "Convention",
      "Biome",
      "oxlint + oxfmt",
      "ESLint + Prettier",
    ])
  })

  test("shows a tick that only sighted readers get, and a bold Gap", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    const row = table(page).getByRole("row", { name: "No enum" })
    const covered = row.getByRole("cell", { name: "Covered" }).first()
    await expect(covered.locator("svg")).toBeVisible()
    await expect(covered.locator("svg")).toHaveAttribute("aria-hidden", "true")
    await expect(row.getByText("Gap", { exact: true })).toHaveCSS(
      "font-weight",
      "700"
    )
  })

  test("links each row to its page, once it has one", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    const linked = await rows(page)
      .getByRole("link")
      .evaluateAll((all) => all.map((link) => link.getAttribute("href")))
    const exists = await Promise.all(
      list.map(async ([id]) => {
        const url = `/conventions/${id}/`
        return (await page.request.get(url)).ok() ? [url] : []
      })
    )
    expect(linked).toEqual(exists.flat())
    expect(linked).toContain(NO_ANY)
    expect(linked.length).toBeLessThan(total)
  })

  test("filters by text, in the title or the id", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    await expect(status(page)).toHaveText("")
    await expect(rows(page)).toHaveCount(total)

    await filter(page).fill("  ENUM no ")
    await expect(rows(page)).toHaveText(["No enum"])
    await expect(sectionsOf(page)).toHaveText(["Types"])
    await expect(status(page)).toHaveText(`1 of ${total} shown`)

    await filter(page).fill("union")
    await expect(rows(page)).toHaveText([
      "A switch over a union handles every case",
    ])

    for (const typed of ["T[], not", "`T[]`, not"]) {
      await filter(page).fill(typed)
      await expect(rows(page)).toHaveText(["T[], not Array<T>"])
    }

    await filter(page).fill("max-params")
    await expect(rows(page)).toHaveText(titles((_, id) => id === "max-params"))

    await filter(page).fill("xyzzy")
    await expect(rows(page)).toHaveCount(0)
    await expect(sectionsOf(page)).toHaveCount(0)
    await expect(status(page)).toHaveText("Nothing matches")

    await filter(page).fill(" ")
    await expect(rows(page)).toHaveCount(total)
    await expect(status(page)).toHaveText("")
  })

  test("shows only Gaps, alone and together with the text", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    await gapsOnly(page).check()
    const gaps = gapsIn("biome", "oxlint", "eslint")
    await expect(rows(page)).toHaveText(gaps)
    await expect(status(page)).toHaveText(`${gaps.length} of ${total} shown`)

    await filter(page).fill("enum")
    await expect(rows(page)).toHaveText(["No enum"])
    await filter(page).fill("no any")
    await expect(status(page)).toHaveText("Nothing matches")
    await gapsOnly(page).uncheck()
    await expect(rows(page).first()).toHaveText("No any")
  })

  test("shows one Toolchain at a time on a small screen", async () => {
    await using opened = await site.open({ viewport: PHONE })
    const { page } = opened
    await page.goto(COVERAGE)
    await expect(headings(page)).toHaveText(["Convention", "Biome"])
    await expect(namesInCells(page)).toHaveCount(0)
    await expect(
      table(page).locator("td").filter({ visible: true })
    ).toHaveCount(total)
    await gapsOnly(page).check()
    await expect(rows(page)).toHaveText(gapsIn("biome"))

    await page.getByRole("radio", { name: "oxlint + oxfmt" }).click()
    await expect(headings(page)).toHaveText(["Convention", "oxlint + oxfmt"])
    await expect(rows(page)).toHaveText(gapsIn("oxlint"))

    await page.setViewportSize(WIDE)
    await expect(headings(page)).toHaveCount(4)
    await expect(rows(page)).toHaveText(gapsIn("biome", "oxlint", "eslint"))
    await expect(page.getByRole("radio")).toHaveCount(0)

    await page.setViewportSize({ height: 740, width: 1023 })
    await expect(page.getByRole("radio")).toHaveCount(3)
    await expect(rows(page)).toHaveText(gapsIn("oxlint"))
    await page.goto(NO_ANY)
    await expect(
      page.getByRole("radio", { name: "oxlint + oxfmt" })
    ).toBeChecked()
  })

  test("never scrolls sideways on a small screen", async () => {
    await using opened = await site.open({ isMobile: true, viewport: PHONE })
    const { page } = opened
    await page.goto(COVERAGE)
    for (const radio of await page.getByRole("radio").all()) {
      await radio.click()
      expect(await overflowOf(page)).toBe(0)
    }
  })

  test("shows everything without JavaScript, and no controls", async () => {
    await using opened = await site.open({
      javaScriptEnabled: false,
      viewport: WIDE,
    })
    const { page } = opened
    await page.goto(COVERAGE)
    const names = table(page).locator("td").getByText("ESLint + Prettier")
    for (const viewport of [WIDE, PHONE]) {
      await page.setViewportSize(viewport)
      await expect(rows(page)).toHaveCount(total)
      await expect(
        table(page).locator("td").filter({ visible: true })
      ).toHaveCount(total * 3)
      await expect(names.filter({ visible: true })).toHaveCount(
        viewport === PHONE ? total : 0
      )
      await expect(page.getByRole("radio")).toHaveCount(0)
      await expect(filter(page)).toBeHidden()
      await expect(gapsOnly(page)).toBeHidden()
    }
    await expect(
      table(page).getByRole("columnheader", { name: "Biome" })
    ).toHaveCount(1)
    expect(await overflowOf(page)).toBeLessThanOrEqual(0)
    await page.emulateMedia({ media: "print" })
    await expect(headings(page)).toHaveCount(4)
    await expect(namesInCells(page)).toHaveCount(0)
  })

  test("prints every Toolchain, and no controls", async () => {
    await using opened = await site.open({
      viewport: { height: 1000, width: 760 },
    })
    const { page } = opened
    await page.goto(COVERAGE)
    await expect(headings(page)).toHaveCount(2)
    await page.emulateMedia({ media: "print" })
    await expect(headings(page)).toHaveCount(4)
    await expect(page.getByRole("radio")).toHaveCount(0)
    await expect(filter(page)).toBeHidden()
    await expect(gapsOnly(page)).toBeHidden()
  })

  test("agrees with its controls after going back", async () => {
    await using opened = await site.open({ viewport: PHONE })
    const { page } = opened
    await page.goto(COVERAGE)
    await gapsOnly(page).check()
    await page.evaluate(() => {
      document.documentElement.dataset.left = ""
    })
    await page.goto(NO_ANY)
    await page.getByRole("radio", { name: "oxlint + oxfmt" }).click()
    await goBack(page)
    await expect(gapsOnly(page)).toBeChecked()
    await expect(headings(page)).toHaveText(["Convention", "oxlint + oxfmt"])
    await expect(rows(page)).toHaveText(gapsIn("oxlint"))
  })

  test("agrees with its controls after going back to a page loaded again", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    await page.evaluate(() => {
      open("about:blank")
    })
    await filter(page).fill("enum")
    await gapsOnly(page).check()
    await rows(page).getByRole("link").click()
    await expect(page).toHaveURL(NO_ENUM)
    await page.goBack()
    await expect(filter(page)).toHaveValue("enum")
    await expect(gapsOnly(page)).toBeChecked()
    await expect(rows(page)).toHaveText(["No enum"])
  })

  test("keeps its headings in view, and a focused link clear of them", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    const target = rows(page).getByRole("link").last()
    await target.focus()
    await page.keyboard.press("Tab")
    await target.evaluate((element) => {
      scrollBy(0, element.getBoundingClientRect().top - 80)
    })
    await page.keyboard.press("Shift+Tab")
    await expect(target).toBeFocused()
    const heading = await headings(page).first().boundingBox()
    const banner = await page.getByRole("banner").boundingBox()
    const link = await page.locator(":focus").boundingBox()
    expect(heading?.y).toBe(banner?.height)
    expect(link?.y).toBeGreaterThanOrEqual(
      (heading?.y ?? 0) + (heading?.height ?? 0)
    )
  })

  test("stays out of search, which finds the Conventions' own pages", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(COVERAGE)
    await page.getByRole("button", { name: "Search" }).click()
    const dialog = page.getByRole("dialog", { name: "Search" })
    await page.keyboard.type("enum")
    await expect(dialog.getByRole("link", { name: "No enum" })).toBeVisible()
    await expect(dialog.getByRole("link", { name: "Coverage" })).toHaveCount(0)
    await dialog.getByRole("searchbox").fill("tick")
    await expect(dialog.getByRole("link", { name: "Coverage" })).toBeVisible()
  })

  test("is linked at the top of the sidebar", async () => {
    await using opened = await site.open({ viewport: WIDE })
    const { page } = opened
    await page.goto(NO_ANY)
    const link = page
      .getByRole("navigation", { name: "Main" })
      .getByRole("link")
      .first()
    await expect(link).toHaveText("Coverage")
    await expect(link).not.toHaveAttribute("aria-current")
    await link.click()
    await expect(page).toHaveURL(COVERAGE)
    await expect(link).toHaveAttribute("aria-current", "page")
    await expect(summaryIn(page, "Types")).toBeVisible()
    await summaryIn(page, "Async").click()
    await page.reload()
    await expect(groupIn(page, "Async")).toHaveAttribute("open")
  })

  for (const colorScheme of ["light", "dark"] as const) {
    for (const viewport of [WIDE, PHONE]) {
      test(`passes accessibility checks at ${viewport.width}px, in ${colorScheme}`, async () => {
        await using opened = await site.open({ colorScheme, viewport })
        const { page } = opened
        await page.goto(COVERAGE)
        expect(await violationsOn(page)).toEqual([])
        await gapsOnly(page).check()
        expect(await violationsOn(page)).toEqual([])
        await filter(page).fill("xyzzy")
        await expect(status(page)).toHaveText("Nothing matches")
        expect(await violationsOn(page)).toEqual([])
      })
    }
  }
})
