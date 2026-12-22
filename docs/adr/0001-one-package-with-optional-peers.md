# One package, with every toolchain's tools as optional peers

kemptlint ships as one npm package holding the CLI and every toolchain's generated config. Linters, formatters and ESLint plugins are optional peer dependencies, and `init` installs only the ones the chosen toolchain needs. All the configs come from one canonical rule list and change together, so one version describes them all.

## Considered options

- **ESLint plugins as regular dependencies**, as ESLint's docs advise for shared configs. Rejected because Biome and oxlint repos would download them too (roughly 58 MB with the likely plugin set), along with `typescript-eslint`'s TypeScript `<6.1` peer range.
- **A CLI package plus one package per toolchain.** Rejected because it means publishing several packages and keeping their versions in step.

## Consequences

- An ESLint repo lists each plugin in its own `package.json`.
- Where a toolchain's config relies on unstable rules (such as Biome's nursery group), its peer range covers only the minor versions the fixtures have been tested on. Each new minor needs a kemptlint release.
