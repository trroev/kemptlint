const THEMES = ["auto", "light", "dark"] as const

type Theme = (typeof THEMES)[number]

/** Starlight reads this key before the first paint. For auto, it has to be missing. */
const KEY = "starlight-theme"

const load = (): Theme => {
  try {
    const saved = localStorage.getItem(KEY)
    return THEMES.find((theme) => theme === saved) ?? "auto"
  } catch {
    return "auto"
  }
}

const save = (theme: Theme): void => {
  try {
    if (theme === "auto") {
      localStorage.removeItem(KEY)
    } else {
      localStorage.setItem(KEY, theme)
    }
  } catch {
    // Storage is blocked, so the choice lasts until the next page.
  }
}

export const startThemeButton = (): void => {
  const root = document.documentElement
  const button = document.querySelector("[data-theme-button]")
  const name = button?.querySelector("[data-theme-name]")
  const systemLight = matchMedia("(prefers-color-scheme: light)")
  let theme = load()

  const show = (): void => {
    const system = systemLight.matches ? "light" : "dark"
    root.dataset.theme = theme === "auto" ? system : theme
    root.dataset.themeChoice = theme
    if (name) {
      name.textContent = theme
    }
  }

  button?.addEventListener("click", () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length] ?? "auto"
    save(theme)
    show()
  })
  systemLight.addEventListener("change", show)
  // Back can show a page as it was left, before a choice on another page.
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) {
      theme = load()
      show()
    }
  })
  show()
}
