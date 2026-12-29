/** The script in `src/overrides/head.astro` reads this key before the first paint. */
const KEY = "kemptlint-toolchain"

const load = (): string | null => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

const save = (toolchain: string): void => {
  try {
    localStorage.setItem(KEY, toolchain)
  } catch {
    // Storage is blocked, so the choice lasts until the next page.
  }
}

/** The chosen Toolchain is on the root element, where every page's styles can read it. */
export const startToolchainSwitcher = (): void => {
  const root = document.documentElement
  const inputs = [
    ...document.querySelectorAll<HTMLInputElement>("[data-toolchain-input]"),
  ]

  const show = (toolchain: string | null): void => {
    for (const input of inputs) {
      if (input.value === toolchain) {
        input.checked = true
        root.dataset.toolchain = toolchain
      }
    }
  }

  for (const input of inputs) {
    input.addEventListener("change", () => {
      show(input.value)
      save(input.value)
    })
  }
  // A quick reader can choose one before this script runs.
  const early = inputs.find(({ checked }) => checked)
  if (early && early.value !== root.dataset.toolchain) {
    show(early.value)
    save(early.value)
  }
  // Back can show a page as it was left, before a choice on another page.
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) {
      show(load())
    }
  })
}
