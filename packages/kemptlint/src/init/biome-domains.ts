import type { Package } from "./repo.ts"

/**
 * Biome's rule groups for one library, and the packages that turn each on.
 * React, test and Next aren't here: kemptlint's own configs turn those on.
 */
const DOMAINS: Record<string, string[]> = {
  drizzle: ["drizzle-orm"],
  playwright: ["@playwright/test"],
  tailwind: ["tailwindcss"],
  tanstackQuery: [
    "@tanstack/react-query",
    "@tanstack/preact-query",
    "@tanstack/solid-query",
    "@tanstack/svelte-query",
    "@tanstack/vue-query",
  ],
  turborepo: ["turbo"],
}

/**
 * Biome reads semver ranges, `*` and "" included. It ignores tags (`latest`)
 * and anything with a protocol or path (`catalog:`, `workspace:^1.0.0`, `npm:`, URLs).
 */
const isReadable = (spec: string): boolean =>
  !/[:/]/.test(spec) && /^\s*([<>=~^]*\s*v?\d|[*x]?\s*$)/i.test(spec)

/** The domains Biome would turn on itself, if it could read the versions. */
export const unreadDomains = (packages: Package[]): string[] =>
  Object.entries(DOMAINS)
    .filter(([, names]) =>
      packages.some(({ manifest }) =>
        [
          manifest.dependencies,
          manifest.devDependencies,
          manifest.peerDependencies,
        ].some((listed) =>
          names.some((name) => {
            const spec = listed?.[name]
            return spec !== undefined && !isReadable(spec)
          }),
        ),
      ),
    )
    .map(([domain]) => domain)
