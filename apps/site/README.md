# The kemptlint site

A static site built with Astro and Starlight. It's private: it has no version and is never published to npm. It needs Node 24.15 or newer 24, although kemptlint itself supports 22.18.

```sh
pnpm --filter site dev
pnpm --filter site build
pnpm --filter site test        # runs the production build on copies of the site
pnpm --filter site typecheck
```

Merging to `main` doesn't always put a change live: see [When the site goes live](../../RELEASING.md#when-the-site-goes-live).

## Copy

Copy lives in Markdown, so it can be reworded without touching a component. Use MDX only where the copy needs a component or a calculated value, such as the count of Conventions.

- Components hold layout and behaviour. The only words in them are short interface labels, such as "Copy".
- Text from the Canonical rule list, such as Rules and Gaps, is generated. Don't repeat it in Markdown.

## Convention pages

Each Convention has one file in `src/content/conventions`, named after its id in the Canonical rule list (`packages/kemptlint/src/conventions.ts`). It holds the title, exactly as in the list, a description and the Rationale. The Rules are added when the site is built.

To publish a page, add its file and remove the id from `src/lib/waiting.ts`. That list only ever shrinks.

The build fails when the pages, the waiting list and the Canonical rule list disagree, and says where.

## Starlight

Starlight is pinned to an exact version, and Renovate updates it in its own PR. Convention pages use its public `StarlightPage` component. Nothing is overridden.
