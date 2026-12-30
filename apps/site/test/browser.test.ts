import type { Locator, Page } from "@playwright/test"

import { after, describe, test } from "node:test"
import { AxeBuilder } from "@axe-core/playwright"
import { expect } from "@playwright/test"

import { serve } from "../test-support/browser.ts"
import { publish } from "../test-support/pages.ts"

const NO_ANY = "/conventions/no-any/"
const NO_ENUM = "/conventions/no-enum/"
const NO_TS_IGNORE = "/conventions/no-ts-ignore/"
const NO_DEFAULT_EXPORT = "/conventions/no-default-export/"

const NO_IMPORT_CYCLES = "/conventions/no-import-cycles/"
const KEBAB_CASE_FILES = "/conventions/kebab-case-files/"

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

test("the header stays in view, and is solid when the system asks for less transparency", async () => {
  await using opened = await site.open({
    colorScheme: "light",
    viewport: { height: 300, width: 1280 },
  })
  const { page } = opened
  await page.goto(NO_ANY)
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
    NO_ANY,
    NO_ENUM,
    NO_TS_IGNORE,
    NO_DEFAULT_EXPORT,
    NO_IMPORT_CYCLES,
    KEBAB_CASE_FILES,
    "/404.html",
  ]) {
    await page.goto(url)
    expect(await width()).toBe(360)
  }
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
