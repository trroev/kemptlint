import type { Loader } from "astro/loaders"

import { existsSync } from "node:fs"

export const oneFilePerPage = (loader: Loader): Loader => ({
  ...loader,
  load: (context) => {
    const { collection, config, store } = context
    return loader.load({
      ...context,
      store: {
        ...store,
        set: (entry) => {
          const stored = store.get(entry.id)?.filePath
          if (
            stored !== undefined &&
            stored !== entry.filePath &&
            existsSync(new URL(stored, config.root))
          ) {
            throw new Error(
              `${collection} contains multiple entries with the same slug: \`${entry.id}\`: ${stored} and ${entry.filePath}`
            )
          }
          return store.set(entry)
        },
      },
    })
  },
})
