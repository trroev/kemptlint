#!/usr/bin/env bash
set -euo pipefail

registry=${REGISTRY:-https://registry.npmjs.org}

production=$(git rev-parse -q --verify refs/remotes/origin/production || true)
if [ -n "$production" ] && ! git merge-base --is-ancestor "$production" HEAD; then
  echo "production has commits that main doesn't." >&2
  exit 1
fi

tagged=$(git tag --list 'v*' --sort=-v:refname | sed -n '1s/^v//p')
attempts=12
while true; do
  npm=$(curl -fsS "$registry/kemptlint")
  if [ -z "$tagged" ] || jq -e --arg v "$tagged" '.versions | has($v)' <<<"$npm" >/dev/null; then
    break
  fi
  attempts=$((attempts - 1))
  if [ "$attempts" = 0 ]; then
    echo "v$tagged is tagged, but npm's answer doesn't have it." >&2
    exit 1
  fi
  sleep "${RETRY_SECONDS:-30}"
done

latest=$(jq -er '."dist-tags".latest' <<<"$npm")
version=$(jq -r .version packages/kemptlint/package.json)
pending=$(find .changeset -name '*.md' ! -name README.md -exec awk '
  FNR == 1 { fences = 0 }
  /^---/ { fences++ }
  fences == 1 && /^["\047]?kemptlint["\047]?[ \t]*:[ \t]*["\047]?(major|minor|patch)/ { print FILENAME }
' {} +)

if [ -z "$pending" ] && [ "$version" = "$latest" ]; then
  target=$(git rev-parse HEAD)
elif ! target=$(git rev-parse -q --verify "refs/tags/v$latest^{commit}"); then
  echo "v$latest isn't tagged yet, so production stays where it is."
  exit 0
fi

if [ -n "$production" ] && git merge-base --is-ancestor "$target" "$production"; then
  echo "production already includes $target."
  exit 0
fi

git push origin "$target:refs/heads/production"
