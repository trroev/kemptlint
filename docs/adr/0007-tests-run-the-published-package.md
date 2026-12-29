# Tests run the published package on real tools

Mocked tools would hide the problems kemptlint exists to solve, so tests install the tarball npm would publish and run the real linters on it, at both ends of each peer range. That explains setup that looks roundabout:

- **The tarball is packed with `--ignore-scripts`**, because `pnpm test` has already built it. Tests that cover installing add the tarball first, so that they test this version and not the one on npm.
- **Tools are installed once and copied into each repo.** The ESLint set is too big to copy, so it's linked.
- **kemptlint is copied, not linked, where resolution matters.** Plugins resolve from its real path, so the lowest ESLint versions need their own copy, and Biome's plugin path is only tested as a package manager would lay it out.
- **Baseline Rules may fire on a fixture, but another Convention's Rule may not.** `@eslint-react`'s copies of the `react-hooks` Rules must stay silent.
- **Conventions that share an ESLint Rule are told apart by message**, and oxlint's reports use other plugin names than its configs, so the tests map them.
- **Each Toolchain is given an error that is only a warning, and one that only type information shows.** Both must still fail `lint`.
- **`strict` is tested on TypeScript 5.8**, the oldest version `init` accepts and the only one tested where `strict` is off by default.
- **Biome pads the README's table**, so the coverage test ignores padding.

## Other tools' behaviour the tests allow for

- pnpm 12 adds a placeholder `test` script when it creates `package.json`.
- npm saves a 0.x `~` as `^`, which means the same there.
- Node warns when it has to guess that a config is a module. No config `init` writes may cause that.
- pnpm's lockfile keys can be longer than a YAML parser allows.
- ESLint fails on a disable comment for a plugin that isn't there, so the README's example gets a stand-in plugin.

## The site's tests

- They build a copy of the site beside the original, so that relative paths and pnpm's links still resolve.
- The release tests use a scratch git repo that ignores the machine's own git settings, such as signing. Their fake npm server is unreferenced, so a failed test can't hang on it.
- The browser tests use full Chromium with the back/forward cache on, because readers have it and Back then shows a page as it was left. Playwright turns it off, and its default headless browser doesn't have it. The browser doesn't keep a page that opened another one, which is how a test gets one that is loaded again.
- A server or browser that has started is closed when a later step fails, because one left open would hang the run.
- The page behind an open menu can't be used, so choosing a Toolchain after Back proves that the menu has closed.
- Pagefind tries twice for each search, so a test that breaks its index has to fail both.
- After a new version of the site, the page asks for the old index until it reads the entry file again. The test stands in for that.
- A listener added by a test runs after the page's own, so what it reads is what the page has settled on.
- `scrollend` is stopped in one test, because some browsers don't have that event.
- Overflow is tested as a phone, because a desktop scrollbar's space would hide a small one.
- axe's `target-size` is part of WCAG 2.2 AA, but off unless it's asked for.
