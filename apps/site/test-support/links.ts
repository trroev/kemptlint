import { glob, readFile } from "node:fs/promises"
import { join, relative } from "node:path"

const ORIGIN = "https://site.test"

const fileOf = (pathname: string): string =>
  decodeURIComponent(pathname)
    .slice(1)
    .replace(/(^|\/)$/, "$1index.html")

const urlOf = (file: string): string =>
  new URL(file.replace(/(^|\/)index\.html$/, "$1"), `${ORIGIN}/`).href

const valuesOf = (html: string, pattern: RegExp): string[] =>
  [...html.matchAll(pattern)].map(([, value = ""]) =>
    value.replaceAll("&amp;", "&")
  )

export const checkLinks = async (
  dist: string
): Promise<{ checked: number; dead: string[] }> => {
  const entries = await Array.fromAsync(
    glob("**/*", { cwd: dist, withFileTypes: true })
  )
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dist, join(entry.parentPath, entry.name)))
  const pages = new Map(
    await Promise.all(
      files
        .filter((file) => file.endsWith(".html"))
        .map(
          async (file) =>
            [file, await readFile(join(dist, file), "utf8")] as const
        )
    )
  )
  const ids = new Map(
    [...pages].map(([file, html]) => [
      file,
      new Set(valuesOf(html, /\sid="([^"]*)"/g)),
    ])
  )
  const isDead = ({ hash, pathname }: URL): boolean => {
    const file = fileOf(pathname)
    return hash === ""
      ? !files.includes(file)
      : ids.get(file)?.has(decodeURIComponent(hash.slice(1))) !== true
  }
  const links = [...pages].flatMap(([file, html]) =>
    valuesOf(html, /<a\s(?:[^>]*\s)?href="([^"]*)"/g)
      .map((href) => ({ file, href, url: new URL(href, urlOf(file)) }))
      .filter(({ url }) => url.origin === ORIGIN)
  )
  return {
    checked: links.length,
    dead: links
      .filter(({ url }) => isDead(url))
      .map(({ file, href }) => `${file}: ${href}`),
  }
}
