---
title: Versioning
description: What counts as a Breaking change, and where to read what changed.
---

## Breaking changes

A change is a Breaking change if updating kemptlint, and nothing else, could make a passing repo fail lint or need an edit:

- a new [Convention](/conventions/)
- a stricter option
- any formatting change

New findings from updating the linter itself don't count.

Until 1.0, Breaking changes bump the minor version.

## What changed

The [changelog on GitHub](https://github.com/trroev/kemptlint/blob/main/packages/kemptlint/CHANGELOG.md) lists every change by version.
