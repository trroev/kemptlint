#!/usr/bin/env bash
# Moves `production`, the branch the site deploys from, forwards to what npm has.
# Run it on a full checkout of main.
set -euo pipefail

registry=${REGISTRY:-https://registry.npmjs.org}

production=$(git rev-parse -q --verify refs/remotes/origin/production || true)
if [ -n "$production" ] && ! git merge-base --is-ancestor "$production" HEAD; then
  echo "production has commits that main doesn't." >&2
  exit 1
fi

latest=$(curl -fsS "$registry/kemptlint" | jq -er '."dist-tags".latest')
version=$(jq -r .version packages/kemptlint/package.json)
pending=$(find .changeset -name '*.md' ! -name README.md)

if [ -z "$pending" ] && [ "$version" = "$latest" ]; then
  target=$(git rev-parse HEAD)
elif ! target=$(git rev-parse -q --verify "refs/tags/v$latest^{commit}"); then
  # The tag workflow adds the tag, then this runs again.
  echo "v$latest isn't tagged yet, so production stays where it is."
  exit 0
fi

if [ -n "$production" ] && git merge-base --is-ancestor "$target" "$production"; then
  echo "production already includes $target."
  exit 0
fi

# Never forced, so git refuses to move it anywhere but forwards.
git push origin "$target:refs/heads/production"
