# How the site tests its examples

Every build of the site runs the real tools on each page's wrong and right example, and shows what they print. A stored copy of the output would go stale with the next linter update, and an example nobody runs can teach something kemptlint rejects.

- **The tools run in two scratch repos**, one for the wrong examples and one for the right ones, set up as `init` leaves a repo without Next. Together in one repo, an example could change what a tool says about another.
- **Each tool runs twice on a wrong example.** Once over all of them, as JSON, to see which Rules fired. Then on the page's file alone, because the summary counts every file and a reader checks one.
- **ESLint is the exception: it runs once.** It takes over a second to start, so a run for every page was most of the site's build time. Each page's part of that one report goes through ESLint's own formatter, and a test checks that the result is what the command prints. The command adds a line when it finds only warnings, which the formatter doesn't. An example like that can't be published, because a Convention's Rule is always an error.
- **A wrong example is caught when at least one claimed Rule fires.** `react-compiler` claims a dozen Rules, and no single example breaks them all. A Baseline Rule doesn't count.
- **A right example must pass every Toolchain, also one with a Gap**, because a reader of any Toolchain may copy it.
- **The page names its mistake.** The tools' own positions don't work: Biome marks a whole `enum`, ESLint gives a start point, and formatters give nothing.
- **A mistake must be there exactly as often as it's listed.** The build then notices when an edit to a Fixture adds or removes one. When one listed text is part of another, the longer one counts.
- **Files keep their names only when they come from a folder.** Most Fixtures are named after their Convention, which would tell a reader nothing. Tools check a folder of several files as a whole, because a cycle is only a cycle with both files.
- **An invisible mistake is tested but not shown.** Printing a CRLF example would look the same as the right one.
- **Conventions that share a Rule aren't told apart.** Every formatting Convention claims just `format`, and three share ESLint's `no-restricted-syntax`. The package's tests already do this for the Fixtures, so it only matters for a page with its own wrong example. Check there that the output is about the right mistake.
- **A tool has to exit with 1 when its output is recorded**, which is how they say they found a problem. For ESLint, its report must have an error for that page instead. That stops most crashes from being published as output. Biome and oxlint also exit with 1 when they can't read a file, but by then they have already caught that file once.
- **Right examples have their own `tsconfig.json`**, because the site itself has no React. It takes the types from the Fixtures' packages.
- **The scratch repos have `next` installed but Biome's Next Rules off.** An example may import from Next, but most readers don't have its Rules.
- **They use kemptlint's tsconfig**, like the examples' own type check. Without `noUncheckedIndexedAccess`, the typed Rules would reject a check that the type checker demands.

## The same output in every build

- **The tools get a clean environment.** oxlint prints one line per problem when an agent runs it, and `::error` lines on GitHub Actions.
- **`FORCE_COLOR` is set and the colours are then removed**, because the tools only draw their output in full for a terminal.
- **Both output streams go to one file**, so that their lines are in the order a terminal shows.
- **oxlint runs on one thread when its output is recorded**, or it reports several files in a different order each time. The command on the page leaves that out.
- **Timings, thread counts and the scratch repo's path are removed.**

## The run of `init`

The landing page shows what `init` prints, for the same reason: a stored copy would go stale.

- **It runs in a scratch git repo with an ESLint and Prettier setup**, committed first, because `init` only deletes files that git can restore.
- **It gets `--no-install`.** Installing would need npm in every build, and before a release the version it asks for isn't published yet.
- **It gets a clean environment, and the scratch repo names its package manager.** `init` would otherwise print the commands of whichever one runs the build.
- **git ignores the machine's own config**, which can demand signed commits or run hooks.

## Smaller choices

- The examples are tested once per build and the result is shared, because the landing page shows one of them too. A failed test isn't kept, or `astro dev` would show its error until it's restarted, even after the example is fixed.
- The site is found with `process.cwd()`, because `import.meta.dirname` isn't the source folder in Astro's build.
- Only half as many pages as the machine has cores are run at once. ESLint loads type information for each, and all of them together exhaust a laptop.
- Code that can scroll has a `tabindex`, so that it can be scrolled by keyboard in every browser. Biome's rule against that is off for the one component that does it.
- Examples share a row when both fit, and never when a line is over 48 characters. Long lines are easier to compare one above the other.
