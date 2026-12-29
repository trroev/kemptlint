/** What the site uses of Pagefind's own API: https://pagefind.app/docs/api/ */
type Found = { excerpt: string; meta: { title: string }; url: string }

type Answer = { results: { data: () => Promise<Found> }[] }

type Pagefind = {
  /** `null` when another search has started since. */
  debouncedSearch: (query: string) => Promise<Answer | null>
  search: (query: string) => Promise<Answer>
}

/** Starlight writes the index here when the site is built. There's none in `astro dev`. */
const PAGEFIND = "/pagefind/pagefind.js"

/** A small file that Pagefind always writes. */
const PAGEFIND_ENTRY = "/pagefind/pagefind-entry.json"

const MOST_RESULTS = 10

/**
 * When part of its index fails to load, Pagefind finds nothing and doesn't say
 * why. It loads that part again on the next search, so an empty answer counts
 * only the second time, and only while the site can be reached.
 */
const searchAgain = async (
  pagefind: Pagefind,
  query: string
): Promise<Answer> => {
  await fetch(PAGEFIND_ENTRY, { cache: "no-store" })
  return pagefind.search(query)
}

/** Said by screen readers too, so there's a message for every outcome. */
const describe = (total: number, query: string): string => {
  if (total === 0) {
    return `Nothing matches “${query}”`
  }
  if (total > MOST_RESULTS) {
    return `The best ${MOST_RESULTS} of ${total} results`
  }
  return total === 1 ? "1 result" : `${total} results`
}

export const startSearch = (): void => {
  const opener = document.querySelector("[data-search-open]")
  const dialog = document.querySelector<HTMLDialogElement>(
    "[data-search-dialog]"
  )
  const input = dialog?.querySelector("input")
  const status = dialog?.querySelector("[data-search-status]")
  const list = dialog?.querySelector("[data-search-results]")
  const template = document.querySelector<HTMLTemplateElement>(
    "template[data-search-result]"
  )
  if (!(opener && dialog && input && status && list && template)) {
    return
  }

  let attempt = 0
  let engine: Promise<Pagefind> | undefined
  const load = (): Promise<Pagefind> => {
    if (!engine) {
      // A browser remembers a failed import by its address, so each new try needs another one.
      const retry = attempt === 0 ? "" : `?retry=${attempt}`
      engine = import(/* @vite-ignore */ `${PAGEFIND}${retry}`)
      attempt += 1
    }
    return engine
  }

  const show = (message: string, found: Found[]): void => {
    status.textContent = message
    list.replaceChildren(
      ...found.map(({ excerpt, meta, url }) => {
        const item = document.importNode(template.content, true)
        const link = item.querySelector("a")
        const text = item.querySelector("p")
        if (link && text) {
          link.href = url
          link.textContent = meta.title
          // Pagefind escapes the page's text, and adds only `<mark>`.
          text.innerHTML = excerpt
        }
        return item
      })
    )
  }

  const search = async (query: string): Promise<void> => {
    try {
      const pagefind = await load()
      const first = await pagefind.debouncedSearch(query)
      if (!first) {
        return
      }
      const answer =
        first.results.length > 0 ? first : await searchAgain(pagefind, query)
      const best = answer.results.slice(0, MOST_RESULTS)
      const found = await Promise.all(best.map((result) => result.data()))
      // The reader may have typed on in the meantime.
      if (input.value.trim() === query) {
        show(describe(answer.results.length, query), found)
      }
    } catch {
      engine = undefined
      if (input.value.trim() === query) {
        show("Search couldn’t load", [])
      }
    }
  }

  const open = (): void => {
    dialog.showModal()
    input.select()
    // Gets a head start. If it fails, the first search tries again and says so.
    load().catch(() => {
      engine = undefined
    })
  }

  opener.addEventListener("click", open)
  dialog.querySelector("[data-search-close]")?.addEventListener("click", () => {
    dialog.close()
  })
  input.addEventListener("input", async () => {
    const query = input.value.trim()
    if (query === "") {
      show("", [])
    } else {
      await search(query)
    }
  })
  // Otherwise Back can show this page with the dialog still over it.
  addEventListener("pagehide", () => {
    dialog.close()
  })
  addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "k") {
      event.preventDefault()
      if (dialog.open) {
        dialog.close()
      } else {
        open()
      }
    }
  })
}
