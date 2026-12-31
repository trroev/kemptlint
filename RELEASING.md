# Releasing

## Every release

1. Each change that affects users brings a changeset (`pnpm changeset`). Before 1.0, a breaking change is a `minor` and everything else is a `patch`. [Versioning](packages/kemptlint/README.md#versioning) says what counts as breaking.
2. Once a changeset is on `main`, the Release workflow opens a PR called "chore: release kemptlint" and keeps it up to date. GitHub holds back its checks: select **Approve workflows to run** on the PR.
3. When they pass, merge that PR. If they won't run, an admin can merge without them (`gh pr merge <number> --squash --admin`). The workflow runs every package check again, but not the site's, and stages the new version on npm. Nothing is live yet.
4. Look at the staged version, then approve it. This asks for 2FA. npm reviews each staged version first, which takes a few minutes: until `pnpm stage list` says `staged` and not `validating`, approving fails with a 409.

   ```sh
   pnpm stage list kemptlint
   pnpm stage download <stage-id>   # optional: the exact tarball
   pnpm stage approve <stage-id>
   ```

   The Staged Packages tab on npmjs.com does the same.

5. Tag it: `gh workflow run tag.yml`. This creates the git tag and the GitHub release from the changelog. If you forget, a daily run does it. The [site](#when-the-site-goes-live) follows.

### When something goes wrong

- **Staging failed:** select **Re-run failed jobs** on that workflow run. A new push doesn't stage the version again. If the job can't sign in to npm, check the [trusted publisher](#how-its-set-up) first.
- **The staged version is bad:** run `pnpm stage reject <stage-id>`, then fix it with a new changeset. The fix gets the next version number. The rejected one is never tagged, but stays in the changelog.

## When the site goes live

The site deploys from the `production` branch, so that it describes the version people can install. Only the Production workflow moves that branch, and only forwards. It runs on every push to `main`, and again after every run of the tag workflow.

- **No release pending:** `main` has no changesets for `kemptlint` and its version is the one on npm. `production` moves to the head of `main`, so a docs fix goes live as soon as it merges.
- **A release is pending:** `production` goes no further than the last release. Everything merged since waits, docs fixes included, until the new version is approved and tagged.
- **Newer changesets are already on `main` when a version is approved:** `production` moves to that release, and the rest waits for the next one.

If you reject a staged version, the site waits for the one that replaces it.

If the workflow fails:

- **npm didn't answer:** select **Re-run failed jobs**, or leave it. The next push to `main` or the daily tag run tries again.
- **"is tagged, but npm's answer doesn't have it":** npm served an old answer for over 5 minutes. Select **Re-run failed jobs**.
- **"refusing to allow a GitHub App to create or update workflow":** a workflow can't push a release whose workflow files differ from those on `main` now. Push it yourself:

  ```sh
  git fetch origin --tags
  git push origin 'v<version>^{commit}:refs/heads/production'
  ```

- **"production has commits that main doesn't":** someone pushed to `production` directly. Find out what the commits are before removing them.

## A new version of a linter or formatter

Renovate opens a PR that updates the dev dependency, never the peer range. For a new Biome, oxlint, oxlint-tsgolint or oxfmt minor, or a new major of ESLint, Prettier or an ESLint plugin, the test "the tested versions are the lowest supported…" fails until you decide, in that PR:

- **Widen** (`<2.7.0` to `<2.8.0`): only if the fixtures pass on every minor in the range. A `patch` before 1.0.
- **Move**, dropping a minor: breaking. Update the tool's `*-lowest` dependency to match the new lower end. ESLint, its plugins and Prettier have theirs in `packages/eslint-lowest` instead, because a plugin finds its peers by their real names.

oxlint and oxfmt release a minor nearly every week. Skipping some is fine: repos stay on the supported minor until kemptlint moves.

`init` installs `^` the lowest version when a range ends at the next major. When it ends inside a major, `init` installs `~` the lowest version, or `~` the newest minor's `.0` if the range covers several. `installSpec` in `packages/kemptlint/src/init/versions.ts` works this out from the peer range, so widening doesn't mean changing it, only the versions `init.test.ts` expects.

`typescript` in `packages/kemptlint` is TypeScript 6, for typescript-eslint. `@typescript/native` is 7, and is what `tsc` runs.

## How it's set up

- **npm** trusts `release.yml` in this repo to stage versions, but not to publish them, so no npm token is stored. If that ever has to be set up again, remove the old one (`npm trust list kemptlint`, then `npm trust revoke kemptlint --id=<id>`) and run the command below. npm drops a new one unless a version is published with it within 2 days.

  ```sh
  npm trust github kemptlint --file release.yml --repo trroev/kemptlint --allow-stage-publish
  ```

- **Provenance** needs this repo to stay public.
- **GitHub Actions** may create pull requests (Settings > Actions > General). Without that, the version PR can't be opened.
- **[Renovate's GitHub App](https://github.com/apps/renovate)** opens the dependency PRs.
