import type { Loader } from "astro/loaders"

import { existsSync } from "node:fs"

type Storing = {
  collection: string
  filePath: string | undefined
  id: string
  root: URL
  stored: string | undefined
}

export const refuseSecondFile = ({
  collection,
  filePath,
  id,
  root,
  stored,
}: Storing): void => {
  if (
    stored !== undefined &&
    stored !== filePath &&
    existsSync(new URL(stored, root))
  ) {
    throw new Error(
      `${collection} contains multiple entries with the same slug: \`${id}\`: ${stored} and ${filePath}`
    )
  }
}

export const oneFilePerPage = (loader: Loader): Loader => ({
  ...loader,
  load: (context) => {
    const { collection, config, store } = context
    return loader.load({
      ...context,
      store: {
        ...store,
        set: (entry) => {
          refuseSecondFile({
            collection,
            filePath: entry.filePath,
            id: entry.id,
            root: config.root,
            stored: store.get(entry.id)?.filePath,
          })
          return store.set(entry)
        },
      },
    })
  },
})
