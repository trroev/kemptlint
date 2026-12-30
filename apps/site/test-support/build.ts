import { execFile } from "node:child_process"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { basename, join } from "node:path"
import { promisify, stripVTControlCharacters } from "node:util"

const SITE = join(import.meta.dirname, "..")
const SKIPPED = new Set([".astro", ".vite", "dist", "test"])

type Built = AsyncDisposable & { dir: string; failure: string | undefined }

export const build = async (
  change?: (site: string) => Promise<void>,
  env?: Record<string, string>
): Promise<Built> => {
  const site = await mkdtemp(join(SITE, "../.site-"))
  await using cleanup = new AsyncDisposableStack()
  cleanup.defer(() => rm(site, { force: true, recursive: true }))
  await cp(SITE, site, {
    filter: (source) => !SKIPPED.has(basename(source)),
    recursive: true,
  })
  await change?.(site)
  const failure = await promisify(execFile)(
    join(SITE, "node_modules/.bin/astro"),
    ["build"],
    {
      cwd: site,
      env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1", ...env },
    }
  ).then(
    () => undefined,
    (error: { stderr: string; stdout: string }) =>
      stripVTControlCharacters(error.stdout + error.stderr)
  )
  const copy = cleanup.move()
  return {
    [Symbol.asyncDispose]: () => copy.disposeAsync(),
    dir: join(site, "dist"),
    failure,
  }
}
