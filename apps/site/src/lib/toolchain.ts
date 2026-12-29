/** The script in `src/overrides/head.astro` reads this key before the first paint. */
const KEY = "kemptlint-toolchain"

/** The chosen Toolchain is on the root element, where every page's styles can read it. */
export const startToolchainSwitcher = (): void => {
  const root = document.documentElement
  const inputs = document.querySelectorAll<HTMLInputElement>(
    "[data-toolchain-input]"
  )
  for (const input of inputs) {
    input.checked = input.value === root.dataset.toolchain
    input.addEventListener("change", () => {
      root.dataset.toolchain = input.value
      try {
        localStorage.setItem(KEY, input.value)
      } catch {
        // Storage is blocked, so the choice lasts until the next page.
      }
    })
  }
}
