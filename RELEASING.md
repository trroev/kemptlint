# Releasing

## Every release

1. Each change that affects users brings a changeset (`pnpm changeset`). Before 1.0, a breaking change is a `minor` and everything else is a `patch`. [Versioning](packages/kemptlint/README.md#versioning) says what counts as breaking.
2. Once a changeset is on `main`, the Release workflow opens a PR called "chore: release kemptlint" and keeps it up to date. GitHub holds back its checks: select **Approve workflows to run** on the PR.
3. Merge that PR. The workflow runs every check again and stages the new version on npm. Nothing is live yet.
4. Look at the staged version, then approve it. This asks for 2FA.

   ```sh
   pnpm stage list kemptlint
   pnpm stage download <stage-id>   # optional: the exact tarball
   pnpm stage approve <stage-id>
   ```

   The Staged Packages tab on npmjs.com does the same.

5. Tag it: `gh workflow run tag.yml`. This creates the git tag and the GitHub release from the changelog. If you forget, a daily run does it.

### When something goes wrong

- **Staging failed:** select **Re-run failed jobs** on that workflow run. A new push doesn't stage the version again.
- **The staged version is bad:** run `pnpm stage reject <stage-id>`, then fix it with a new changeset. The fix gets the next version number. The rejected one is never tagged, but stays in the changelog.

## A new version of a linter or formatter

Renovate opens a PR that updates the dev dependency, never the peer range. For a new Biome, oxlint, oxlint-tsgolint or oxfmt minor, or a new major of ESLint, Prettier or an ESLint plugin, the test "the tested versions are the lowest supported…" fails until you decide, in that PR:

- **Widen** (`<2.7.0` to `<2.8.0`): only if the fixtures pass on every minor in the range. A `patch` before 1.0.
- **Move**, dropping a minor: breaking. Update the tool's `*-lowest` dependency to match the new lower end. ESLint, its plugins and Prettier have theirs in `packages/eslint-lowest` instead, because a plugin finds its peers by their real names.

oxlint and oxfmt release a minor nearly every week. Skipping some is fine: repos stay on the supported minor until kemptlint moves.

`init` installs `~` the lowest version when a range ends inside a major, and `^` when it ends at the next one, so widening over several minors also means changing `installSpec` in `packages/kemptlint/src/init/versions.ts`.

`typescript` in `packages/kemptlint` is TypeScript 6, for typescript-eslint. `@typescript/native` is 7, and is what `tsc` runs.

## Once, before the first release

- [ ] Install [Renovate's GitHub App](https://github.com/apps/renovate) on this repo only.
- [ ] Under Settings > Actions > General, turn on **Allow GitHub Actions to create and approve pull requests**. Without it the version PR can't be opened.

## The first publish

npm can only link a trusted publisher to a package that exists, so `0.1.0` goes out by hand, without provenance.

1. Remove "Not yet published" from both READMEs, and check that CI passes on `main`.
2. Check what going public exposes: issues, every branch (including `research/*` and `prototype/*`), and the email address in the commits. Then make the repo public. Provenance needs that.
3. Publish from an up-to-date `main`, then tag it straight away. The tag workflow can't: it looks for the commit that set the version, and `0.1.0` was there from the start.

   ```sh
   npm login
   pnpm install
   pnpm test
   pnpm --filter kemptlint publish --access public
   gh release create v0.1.0 --target "$(git rev-parse HEAD)" --title v0.1.0 --notes "First release."
   ```

4. In the package's settings on npmjs.com, add a trusted publisher: GitHub Actions, owner `trroev`, repository `kemptlint`, workflow `release.yml`, no environment. Allow `npm stage publish` only, not `npm publish`.
5. Release `0.1.1` through the steps above **within 2 days**, or npm drops the trusted publisher. This is also the first real test of staging from CI. If the stage job can't sign in, add `--loglevel=debug` to its `pnpm stage publish` command.
6. Check that `0.1.1` shows provenance on npmjs.com.
