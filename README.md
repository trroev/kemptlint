# kemptlint

Your lint and format conventions, installed into any repo in the toolchain it uses: Biome, oxlint + oxfmt, or ESLint + Prettier.

See [`packages/kemptlint`](packages/kemptlint/README.md) for what it covers and how `init` works.

## Development

To send a change, read [`CONTRIBUTING.md`](CONTRIBUTING.md) first.

```sh
pnpm install
pnpm build      # generates the configs, which aren't committed
pnpm test       # builds first
pnpm lint
pnpm typecheck
pnpm publint    # checks what would be published
```

To add a convention, write its fixture in `packages/fixtures/src/<id>.ts`, or in a folder of that name if it needs several files, add the entry to `packages/kemptlint/src/conventions.ts`, and run `pnpm --filter kemptlint coverage` to update the README's table. Then add its page to the site, as [the site's README](apps/site/README.md#convention-pages) describes: the site's build fails without one.

A change that affects users needs a changeset: run `pnpm changeset` and pick the bump from the [versioning policy](packages/kemptlint/README.md#versioning). [`RELEASING.md`](RELEASING.md) covers the rest.
