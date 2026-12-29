import type { Package } from "./repo.ts"

const DOMAINS = {
  playwright: "@playwright/test",
  turborepo: "turbo",
}

export const listedDomains = (packages: Package[]): string[] =>
  Object.entries(DOMAINS)
    .filter(([, name]) =>
      packages.some(({ manifest }) =>
        [
          manifest.dependencies,
          manifest.devDependencies,
          manifest.peerDependencies,
        ].some((listed) => listed?.[name] !== undefined)
      )
    )
    .map(([domain]) => domain)
