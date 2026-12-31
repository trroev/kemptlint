# The kemptlint site

A static site built with Astro and Starlight. It's private: it has no version and is never published to npm. It needs Node 24.15 or newer 24, although kemptlint itself supports 22.18.

```sh
pnpm --filter site dev
pnpm --filter site build
pnpm --filter site test        # runs the production build on copies of the site
pnpm --filter site typecheck
```

`dev`, `build` and `test` build kemptlint first, because the examples are checked with its built configs.

The tests drive a real browser. Install it once, and again after a Playwright update: `pnpm --filter site exec playwright install chromium`.

Merging to `main` doesn't always put a change live: see [When the site goes live](../../RELEASING.md#when-the-site-goes-live).

## Hosting

Vercel builds the site from this repo. Every PR from a branch of this repo gets a preview. Production deploys when the Production workflow pushes the `production` branch.

These settings live only on Vercel, in the `kemptlint` project:

- **Production branch:** `production`, under Settings > Environments > Production > Branch Tracking.
- **Root directory:** `apps/site`, with files outside it included, because the site reads the Canonical rule list from source.
- **Previews:** only visible when signed in to Vercel.

Node and pnpm follow the repo: `engines.node` in this folder's `package.json`, and `packageManager` in the root one.

## Copy

Copy lives in Markdown, so it can be reworded without touching a component. Use MDX only where the copy needs a component or a calculated value, such as the count of Conventions.

- Components hold layout and behaviour. The only words in them are short interface labels, such as "Copy".
- Text from the Canonical rule list, such as Rules and Gaps, is generated. Don't repeat it in Markdown.

## The landing page

All its copy is in `src/pages/index.mdx`, in the order the page shows it. The totals are calculated there, and the Convention shown in full comes from the same files as its own page. Change the `3` beside the total when the headline names more or fewer Conventions.

The index is generated from the Canonical rule list. The output of `init` comes from a real run during the build, set up in `src/lib/init-run.ts`. The build fails when that run does, and it needs `git`.

This page isn't a Starlight page. `src/layouts/landing.astro` is its whole HTML document, with its own small reset and header styles. [ADR 0009](../../docs/adr/0009-what-the-site-scripts-and-styles-allow-for.md#the-landing-page) says why.

## Docs pages

Every other page is Markdown or MDX in `src/content/docs`, Starlight's own collection. Its path is its address: `docs/biome.mdx` is `/docs/biome/`.

The site has two parts, Docs and Conventions, listed in `src/lib/areas.ts`. The first folder of an address decides which part a page is in, and so its sidebar and which header link is marked.

To add a page to the docs, put it in `src/content/docs/docs` and list it in a group under `sidebar` in `astro.config.ts`. That order also decides the previous and next links. A Toolchain page reads the versions it needs from kemptlint's `package.json`, so they're never typed by hand.

A new `init` flag needs an entry in `docs/cli.md`. A test fails if `--help` lists a flag that page doesn't. Another fails if a code example in kemptlint's README is on no docs page.

Code blocks are one colour, set by the Shiki theme in `astro.config.ts`. A test follows every internal link on the built site, and fails on a missing page or heading.

`conventions/index.mdx` is the Coverage table. The words around it are in the MDX file, and the table is generated from the Canonical rule list, so a new Convention needs no change there. A row links to its Convention's page once that page exists.

## Convention pages

Each Convention has one file in `src/content/conventions`, named after its id in the Canonical rule list (`packages/kemptlint/src/conventions.ts`). It holds the title, exactly as in the list, a description, the Rationale and one of these:

- **`mistake`**: the text to underline in the wrong example, in its code or in a file name the page shows. Use a list for several, and repeat a text that's there more than once. Each must be there exactly as often as it's listed.
- **`invisible: true`**: for a mistake that can't be seen, such as a line ending. The page has no examples, only the tools' output, so the Rationale has to explain it. The examples are still tested.

The Rules, notes, Gaps and tool output are added when the site is built.

The examples are real files in `src/examples/<id>`:

- **`right.ts` or `right.tsx`** has to pass every Toolchain, also one with a Gap, and the type check in `src/examples/tsconfig.json`. Leave it out when the Fixture has a corrected version in `packages/fixtures/src/fixed`.
- **`wrong.ts` or `wrong.tsx`** is only for when the Fixture reads badly. Otherwise the page shows the Fixture. Every Toolchain that covers the Convention has to catch it.

Either can be a folder instead, `right/` or `wrong/`, when the example is several files or the file's name matters. The page then shows each file's name. A Fixture that's a folder works the same way. To show just one of its files, as if it were the whole Fixture, name it in the page's `fixture`.

This repo's own lint skips the folder, comments included, because the build already checks it.

`astro dev` tests the examples once. Restart it after changing one.

To publish a page, add its file and its right example, and remove the id from `src/lib/waiting.ts`. That list only ever shrinks.

The build fails when the pages, the waiting list and the Canonical rule list disagree, or an example doesn't hold, and says where. [ADR 0010](../../docs/adr/0010-how-the-site-tests-its-examples.md) explains how the examples are run.

## Starlight

Starlight is pinned to an exact version, and Renovate updates it in its own PR. Convention pages use its public `StarlightPage` component.

The design also relies on parts of Starlight that can change in any version. On every update, check:

- **Overrides**, in `src/overrides`. Compare each with Starlight's own version:
  - `Head` adds `src/components/page-setup.astro`: the fonts, and the script that restores the reader's choices before the first paint. It also renders Starlight's own.
  - `Header` replaces the title, search, social links and theme select.
  - `PageTitle` replaces the title, with the Convention's number and Section on convention pages.
  - `Sidebar` replaces the list, the way it's remembered, and the menu's footer on phones. For the docs it reads the groups from the route's `sidebar`.
- **Internal class names**, in `src/styles/starlight.css`: `.page > .header`, `.content-panel`, `.sl-markdown-content`, `.sl-menu-button`, `.right-sidebar-panel`, `mobile-starlight-toc .toggle`, `.pagination-links` and `.not-content`. The last is also on our own components, to keep Starlight's Markdown styles off them. All the `--sl-*` variables are set there too.
- **Internal names in our components:**
  - the `starlight__sidebar` id, for the sidebar's scroll position. On phones it's a popover, which our script places when it opens and closes when the reader leaves.
  - the `_top` id on the title, which the skip link and the table of contents point to
  - the `starlight-theme` key in `localStorage` and the `data-theme` attribute, which Starlight's `ThemeProvider` sets before the first paint. A missing key means auto.
  - the route's `id`, such as `conventions/no-any`
  - the `--sl-nav-height` variable and the `scroll-padding-top` Starlight sets from it, which the Coverage table raises by the height of its own headings
  - the `data-has-sidebar` attribute, for whether a page has a menu on phones
- **The landing page** imports Starlight's `ThemeProvider` component, and no other part of it.
- **Internal modules:** none is imported. Search calls [Pagefind's API](https://pagefind.app/docs/api/) at `/pagefind/pagefind.js`, where Starlight writes the index.
- **Cascade layers:** Starlight's styles are in layers and ours aren't, so ours win. If that changes, the design breaks in many places at once.

## Styles

Each component has a CSS Module beside it. Two files are global: `src/styles/variables.css` holds the colours, spacing and page theme, and `src/styles/starlight.css` holds everything that changes Starlight's own markup.

Colours are written in `oklch()` and named for what they're for, such as `--color-text-quiet` or `--color-border`, not for how they look. Components use those variables and never a colour of their own.

The fonts are in `src/fonts`, already cut down to Latin characters. Their licences are in `public/fonts`, and are served with the site.
