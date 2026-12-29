import type { BrowserContextOptions, Page } from "@playwright/test"

import { join } from "node:path"
import { chromium } from "@playwright/test"
import { preview } from "astro"

import { build } from "./build.ts"

type Opened = AsyncDisposable & { page: Page }

type Served = AsyncDisposable & {
  open: (options?: BrowserContextOptions) => Promise<Opened>
}

export const serve = async (
  change?: (site: string) => Promise<void>
): Promise<Served> => {
  await using started = new AsyncDisposableStack()
  const site = started.use(await build(change))
  if (site.failure !== undefined) {
    throw new Error(site.failure)
  }
  const server = await preview({
    logLevel: "error",
    root: join(site.dir, ".."),
    server: { port: 0 },
  })
  started.defer(() => server.stop())
  const browser = await chromium.launch({
    channel: "chromium",
    ignoreDefaultArgs: ["--disable-back-forward-cache"],
  })
  started.defer(() => browser.close())
  const running = started.move()
  return {
    [Symbol.asyncDispose]: () => running.disposeAsync(),
    open: async (options) => {
      const context = await browser.newContext({
        baseURL: `http://localhost:${server.port}`,
        ...options,
      })
      context.setDefaultTimeout(5000)
      return {
        [Symbol.asyncDispose]: () => context.close(),
        page: await context.newPage(),
      }
    },
  }
}
