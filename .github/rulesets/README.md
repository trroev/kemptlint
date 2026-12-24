# Rulesets

Sized for a solo maintainer: no reviews or signed commits are required.

- **`main.json`**: changes reach `main` only through a squash-merged PR that passes CI. Force pushes and deletion are blocked. An admin can merge a PR past these rules (`gh pr merge <number> --squash --admin`), but can't push directly.
- **`release-tags.json`**: a `v*` tag can't be moved or deleted. Creating one stays open, because the tag workflow does that.
- **`frozen-branches.json`**: `research/*`, `prototype/*` and `measure/*` can be created, but not changed or deleted after that. Issues link to them as evidence.

The last two have no bypass. For a rare exception, disable the ruleset under Settings > Rules, then enable it again.

Nothing applies the JSON automatically. After an edit, apply it by hand:

```sh
# find <id>
gh api repos/{owner}/{repo}/rulesets --jq '.[] | "\(.id) \(.name)"'
# update
gh api --method PUT repos/{owner}/{repo}/rulesets/<id> --input .github/rulesets/<name>.json
# create, if it doesn't exist
gh api --method POST repos/{owner}/{repo}/rulesets --input .github/rulesets/<name>.json
```

The required checks must match the job names in `.github/workflows/ci.yml` and `.github/workflows/site.yml`. When you rename a job or change the Node versions in `ci.yml`, update `main.json` and apply it just before merging.

## Other settings

These live only on GitHub, under Settings:

- **Merging:** squash only, and branches are deleted after merging.
- **Actions:** every action must be pinned to a full commit SHA. Only GitHub's own actions, `pnpm/setup` and `changesets/action` may run, so allow a new one before using it. Workflows from any outside contributor's PR wait for approval.
- **Security:** secret scanning, push protection, private vulnerability reporting and Dependabot alerts are on.
