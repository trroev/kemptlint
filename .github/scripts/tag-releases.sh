#!/usr/bin/env bash
# Creates the git tag and GitHub release for every version on npm that has no tag.
set -euo pipefail

package=packages/kemptlint
registry=${REGISTRY:-https://registry.npmjs.org}
body=$(mktemp)

status=$(curl -sS -o "$body" -w '%{http_code}' "$registry/kemptlint")
if [ "$status" = 404 ]; then
  echo "kemptlint isn't on npm yet."
  exit 0
elif [ "$status" != 200 ]; then
  echo "npm answered $status." >&2
  exit 1
fi

# 0.0.0-stage is the placeholder npm makes for a package's first staged version.
for version in $(jq -r '.versions | keys[] | select(. != "0.0.0-stage")' "$body"); do
  tag="v$version"
  if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
    continue
  fi
  # The push that set this version is the one that was staged. A later bump also
  # matches, so take the oldest.
  commit=$(git log --first-parent --format=%H -S"\"version\": \"$version\"" -- "$package/package.json" | tail -n 1)
  if [ -z "$commit" ]; then
    echo "No commit on main sets version $version." >&2
    exit 1
  fi
  notes=$(git show "$commit:$package/CHANGELOG.md" |
    awk -v heading="## $version" '/^## / { on = ($0 == heading); next } on')
  gh release create "$tag" --target "$commit" --title "$tag" --notes "$notes"
done
