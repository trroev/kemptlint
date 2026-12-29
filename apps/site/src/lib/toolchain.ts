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
  } catch {}
}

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
  const early = inputs.find(({ checked }) => checked)
  if (early && early.value !== root.dataset.toolchain) {
    show(early.value)
    save(early.value)
  }
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) {
      show(load())
    }
  })
}
