import type { Package } from "./repo.ts"

/**
 * Biome's rule groups for one library, and the package that calls for each.
 * React, test and Next aren't here: kemptlint's own configs turn those on.
 * Nor are Drizzle, Tailwind and TanStack Query: their groups report nothing on their own.
 */
const DOMAINS = {
  playwright: "@playwright/test",
  turborepo: "turbo",
}

/**
 * The domains of every library a package lists. Biome only looks in the
 * package.json nearest to a file, so it misses one that's listed at the root.
 */
export const listedDomains = (packages: Package[]): string[] =>
  Object.entries(DOMAINS)
    .filter(([, name]) =>
      packages.some(({ manifest }) =>
        [
          manifest.dependencies,
          manifest.devDependencies,
          manifest.peerDependencies,
        ].some((listed) => listed?.[name] !== undefined),
      ),
    )
    .map(([domain]) => domain)
