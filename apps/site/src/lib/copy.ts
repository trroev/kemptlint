const SHOWN_FOR = 2000

const copy = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

const start = (command: HTMLElement): void => {
  const button = command.querySelector<HTMLElement>("[data-copy-text]")
  const status = command.querySelector("[data-copy-status]")
  let hiding: ReturnType<typeof setTimeout> | undefined

  const show = (result: string, message: string): void => {
    command.dataset.copy = result
    if (status) {
      status.textContent = message
    }
  }

  button?.addEventListener("click", async () => {
    const isCopied = await copy(button.dataset.copyText ?? "")
    clearTimeout(hiding)
    if (isCopied) {
      show("copied", "Copied")
    } else {
      show("failed", "Couldn't copy")
    }
    hiding = setTimeout(() => show("", ""), SHOWN_FOR)
  })
}

export const startCopyButtons = (): void => {
  for (const command of document.querySelectorAll<HTMLElement>("[data-copy]")) {
    start(command)
  }
}
