// Shared by every variant. Works on plain markup: without it, all toolchains and rows are visible.
const root = document.documentElement
const all = <T extends HTMLElement>(q: string, from: ParentNode = document) => [...from.querySelectorAll<T>(q)]

const setToolchain = (value: string): void => {
  root.dataset.toolchain = value
  try { localStorage.setItem("kemptlint-toolchain", value) } catch {}
  for (const input of all<HTMLInputElement>("input[data-toolchain-input]")) input.checked = input.value === value
  document.dispatchEvent(new Event("toolchain"))
}
for (const input of all<HTMLInputElement>("input[data-toolchain-input]"))
  input.addEventListener("change", () => setToolchain(input.value))
setToolchain(root.dataset.toolchain ?? "biome")

for (const button of all<HTMLButtonElement>("[data-copy]")) {
  const status = button.querySelector("[data-status]")
  let timer = 0
  button.addEventListener("click", async () => {
    let copied = true
    try { await navigator.clipboard.writeText(button.dataset.copy ?? "") } catch { copied = false }
    button.toggleAttribute("data-copied", copied)
    if (status) status.textContent = copied ? "Copied" : "Couldn't copy"
    status?.classList.toggle("vh", copied)
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      delete button.dataset.copied
      if (status) status.textContent = "Copy"
      status?.classList.add("vh")
    }, 1600)
  })
}

for (const button of all("[data-theme-toggle]"))
  button.addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light"
    root.dataset.theme = next
    try { localStorage.setItem("starlight-theme", next) } catch {}
  })

for (const filter of all("[data-filter]")) {
  const search = filter.querySelector<HTMLInputElement>("[type=search]")
  const gaps = filter.querySelector<HTMLInputElement>("[data-gaps-only]")
  const count = filter.querySelector("[data-count]")
  const switcher = filter.querySelector<HTMLElement>(".switch")
  const apply = (): void => {
    const query = search?.value.trim().toLowerCase() ?? ""
    let shown = 0
    for (const row of all("[data-row]", filter)) {
      // With no switch in view, every toolchain is, so any gap counts.
      const tool = row.dataset.tool ?? (switcher?.checkVisibility() ? root.dataset.toolchain : undefined)
      const gapsHere = (row.dataset.gaps ?? "").split(" ").filter(Boolean)
      const matches =
        (row.dataset.text ?? "").toLowerCase().includes(query) &&
        (!gaps?.checked || (tool ? gapsHere.includes(tool) : gapsHere.length > 0))
      row.hidden = !matches
      if (matches && row.checkVisibility()) shown += 1
    }
    for (const group of all("[data-group]", filter)) group.hidden = !group.querySelector("[data-row]:not([hidden])")
    if (count) count.textContent = shown === 0 ? "Nothing matches" : `${shown} shown`
  }
  search?.addEventListener("input", apply)
  gaps?.addEventListener("change", apply)
  document.addEventListener("toolchain", apply)
  matchMedia("(max-width: 50rem)").addEventListener("change", apply)
  apply()
}

// The sidebar's groups stay as the reader left them. The current page's group is always open.
for (const group of all<HTMLDetailsElement>("details[data-nav-group]")) {
  const key = `kemptlint-nav-${group.dataset.navGroup}`
  try { if (sessionStorage.getItem(key)) group.open = true } catch {}
  group.addEventListener("toggle", () => {
    try { group.open ? sessionStorage.setItem(key, "1") : sessionStorage.removeItem(key) } catch {}
  })
}

// Variant C: one tab stop for the whole grid, then arrow keys.
for (const sheet of all("[data-sheet]")) {
  const tiles = all<HTMLAnchorElement>("a[data-tile]", sheet)
  const readout = sheet.querySelector<HTMLElement>("[data-readout]")
  const here = Math.max(0, tiles.findIndex((f) => f.hasAttribute("aria-current") || f.hasAttribute("data-start")))
  const show = (tile: HTMLAnchorElement): void => {
    for (const f of tiles) f.toggleAttribute("data-active", f === tile)
    if (!readout) return
    for (const cell of all("[data-cell]", readout)) cell.innerHTML = tile.querySelector(`template`)?.content.querySelector(`[data-for-cell=${cell.dataset.cell}]`)?.innerHTML ?? ""
  }
  tiles.forEach((tile, i) => {
    tile.tabIndex = i === here ? 0 : -1
    tile.addEventListener("pointerenter", () => show(tile))
    tile.addEventListener("focus", () => {
      for (const f of tiles) f.tabIndex = f === tile ? 0 : -1
      show(tile)
    })
    tile.addEventListener("keydown", (event) => {
      const across = tiles.filter((t) => t.offsetTop === tiles[0]?.offsetTop).length
      const to = { ArrowDown: i + across, ArrowLeft: i - 1, ArrowRight: i + 1, ArrowUp: i - across, End: tiles.length - 1, Home: 0 }[event.key]
      if (to === undefined) return
      event.preventDefault()
      event.stopPropagation()
      tiles[to]?.focus()
    })
  })
  const start = tiles[here]
  if (start) {
    show(start)
  }
}

// Prototype only: arrow keys switch variants.
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
  if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable], [data-sheet]")) return
  const link = { ArrowLeft: "prev", ArrowRight: "next" }[event.key]
  if (link) document.querySelector<HTMLAnchorElement>(`[data-variant-${link}]`)?.click()
})
