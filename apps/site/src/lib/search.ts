/** What the site uses of Pagefind's own API: https://pagefind.app/docs/api/ */
type Found = { excerpt: string; meta: { title: string }; url: string }

type Answer = { results: { data: () => Promise<Found> }[] }

type Engine = {
  /** `null` when another search has started since. */
  debouncedSearch: (query: string) => Promise<Answer | null>
  destroy: () => Promise<void>
  search: (query: string) => Promise<Answer>
}

type Pagefind = Engine & { createInstance: () => Engine }

/** Starlight writes the index here when the site is built. There's none in `astro dev`. */
const PAGEFIND = "/pagefind/pagefind.js"

const MOST_RESULTS = 10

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
  /** Takes over from `engine` when a new version of the site has replaced its index. */
  let renewed: Engine | undefined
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

  /**
   * When part of its index fails to load, Pagefind finds nothing and doesn't
   * say why. After a new version of the site, the results it finds can be gone.
   * A new instance reads everything from the start, and fails if the site can't
   * be reached, so only its answer counts then.
   */
  const searchAgain = async (
    pagefind: Pagefind,
    query: string
  ): Promise<Answer> => {
    const instance = pagefind.createInstance()
    const answer = await instance.search(query)
    if (answer.results.length > 0) {
      renewed = instance
    } else {
      await instance.destroy()
    }
    return answer
  }

  const read = ({ results }: Answer): Promise<Found[]> =>
    Promise.all(results.slice(0, MOST_RESULTS).map((result) => result.data()))

  const search = async (query: string): Promise<void> => {
    try {
      const pagefind = await load()
      let answer = await (renewed ?? pagefind).debouncedSearch(query)
      if (!answer) {
        return
      }
      let found = await read(answer).catch(() => [])
      if (found.length === 0) {
        answer = await searchAgain(pagefind, query)
        found = await read(answer)
      }
      // The reader may have typed on in the meantime.
      if (input.value.trim() === query) {
        show(describe(answer.results.length, query), found)
      }
    } catch {
      engine = undefined
      renewed = undefined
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
    // With Caps Lock on, the key is "K".
    const pressed =
      (event.metaKey || event.ctrlKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === "k"
    if (pressed) {
      event.preventDefault()
      // A held key repeats, and would open and close it over and over.
      if (event.repeat) {
        return
      }
      if (dialog.open) {
        dialog.close()
      } else {
        open()
      }
    }
  })
}
