const wordsIn = (text: string): string[] =>
  text.toLowerCase().replaceAll("`", "").split(/\s+/).filter(Boolean)

export const startCoverageFilter = (): void => {
  const text = document.querySelector<HTMLInputElement>("[data-coverage-text]")
  const gapsOnly = document.querySelector<HTMLInputElement>(
    "[data-coverage-gaps]"
  )
  const status = document.querySelector("[data-coverage-status]")
  const table = document.querySelector("[data-coverage-table]")
  if (!(text && gapsOnly && status && table)) {
    return
  }

  const headings = [
    ...table.querySelectorAll<HTMLElement>("thead [data-coverage-column]"),
  ]
  const groups = [...table.querySelectorAll("tbody")].map((body) => ({
    body,
    rows: [...body.querySelectorAll<HTMLElement>("[data-coverage-row]")].map(
      (row) => ({
        gaps: [...row.querySelectorAll<HTMLElement>("[data-coverage-gap]")].map(
          ({ dataset }) => dataset.coverageColumn
        ),
        row,
        text: wordsIn(row.dataset.coverageRow ?? "").join(" "),
      })
    ),
  }))
  const total = groups.flatMap(({ rows }) => rows).length

  const update = (): void => {
    const words = wordsIn(text.value)
    const columns = new Set(
      headings
        .filter((heading) => heading.checkVisibility())
        .map(({ dataset }) => dataset.coverageColumn)
    )
    let shown = 0
    for (const { body, rows } of groups) {
      const before = shown
      for (const { gaps, row, text: name } of rows) {
        const isShown =
          words.every((word) => name.includes(word)) &&
          (!gapsOnly.checked || gaps.some((column) => columns.has(column)))
        row.hidden = !isShown
        shown += Number(isShown)
      }
      body.hidden = shown === before
    }
    const filtered = words.length > 0 || gapsOnly.checked
    const count = shown > 0 ? `${shown} of ${total} shown` : "Nothing matches"
    status.textContent = filtered ? count : ""
  }

  text.addEventListener("input", update)
  gapsOnly.addEventListener("change", update)
  addEventListener("resize", update)
  addEventListener("pageshow", update)
  new MutationObserver(update).observe(document.documentElement, {
    attributeFilter: ["data-toolchain"],
  })
  update()
}
