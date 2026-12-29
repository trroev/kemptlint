# How the release and site workflows are split

A release is staged on npm, approved by a person, then tagged, and the site follows npm. Each step is its own workflow, so that a failure in one can't block or fake another. [RELEASING.md](../../RELEASING.md) has the steps. These are the reasons behind the files in `.github`.

## Release (`release.yml`)

- **Only the push that changes the version stages it.** Asking npm instead would stage again on every push made while a version waits for approval.
- **Only the version PR job has a `concurrency` group.** A queued run can be dropped, which must never happen to staging.
- **The `stage` job installs no dependencies**, because it's the only one that can get an npm token. It checks out the repo only for the pnpm version in `package.json`.
- **`--provenance` is explicit.** Without it, pnpm only warns if it can't tell that the package and repo are public, and stages a version that can never get provenance.
- **`shell: bash` is explicit**, which makes GitHub fail a step when an earlier command in a pipe fails.
- **The build comes before `version-packages` and before lint**, because the Biome config extends the built one. `pnpm pack` builds through `prepack`.

## Tags (`tag.yml`, `tag-releases.sh`)

- **The tag waits until npm has the version**, because a staged version can still be rejected. The schedule catches a forgotten run.
- **`0.0.0-stage` is skipped.** It's the placeholder npm makes for a package's first staged version.
- **The oldest commit that matches the version is tagged.** That's the one that was staged; a later bump also matches.

## Site (`site.yml`, `production.yml`, `move-production.sh`)

- **The site's checks are separate from `ci.yml`**, which the release workflow runs, so a problem with the site can't stop a release. They use a newer Node, because Astro needs one.
- **Moving `production` is separate from tagging**, so a problem there can't fail a release. It runs however the tag workflow ended, because the script asks npm itself. A queued run can be dropped, because the newer one looks at the same things.
- **An npm answer without the newest tag is retried.** npm's CDN can serve one up to 5 minutes old, and a version is only tagged once npm has it.
- **Only changesets that name `kemptlint` count as pending.** One for a private package is never used up, so it would hold the site back for good.
- **The push is never forced**, so git refuses to move `production` anywhere but forwards. That checkout keeps its credentials, because the script pushes. If the version isn't tagged yet, the script stops, and runs again after the tag workflow.

## Checks

- The `main` ruleset requires the job names in `ci.yml` and `site.yml`: see `.github/rulesets/README.md`.
- CI varies only Node. The tests cover the lowest and highest version of each tool.

## Site code

- The site imports the Canonical rule list from source, because it isn't one of the package's public exports.
- `waiting.ts` only ever shrinks: an id is removed in the PR that adds its page, and never added.
- `prerenderConflictBehavior: "error"` also fails the build when two content files share an id, such as a `.md` and a `.mdx`.
- Backticks are stripped from page titles and descriptions, because `<title>` and `<meta>` show Markdown as typed.
- The sidebar has `overflow-anchor: none`. Until the code font loads, rows with code can have another height, and when it arrives the browser's scroll anchoring would move the pane a few pixels from where the reader left it.
