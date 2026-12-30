# Contributing

Thanks for your interest in kemptlint. It's a small, opinionated project with one maintainer, so please ask before you write code.

## Reporting a bug

[Open a bug report](https://github.com/trroev/kemptlint/issues/new?template=bug.yml) with the smallest example that shows the problem.

Report a security problem [privately](https://github.com/trroev/kemptlint/security/advisories/new), not in an issue.

## Before you open a pull request

1. Find the issue, or open one that describes the problem or idea.
2. Comment that you'd like to work on it, and wait for the maintainer to say yes.

Issues labelled [`help wanted`](https://github.com/trroev/kemptlint/labels/help%20wanted) are the best place to start. Ones labelled `ready-for-agent` are reserved for the maintainer's own agents, unless you've asked and been told yes.

You can skip this for a typo, a broken link or a similarly small docs fix.

A pull request that nobody agreed to may be closed, even if the code is good. It may overlap with planned work, or add something the project doesn't want to maintain.

## Making the change

The [README](README.md#development) covers setup, the commands and how to add a convention. You need the pnpm version in `package.json`, and Node 22.18 or newer. The [site](apps/site/README.md) needs Node 24.15 or newer 24.

- **Keep it to the issue.** Put anything else you find in a new issue.
- **Test it.** A bug fix needs a test that fails without the fix.
- **Don't add code comments.** Lint fails on them, and [ADR 0002](docs/adr/0002-no-comments-in-this-repo.md) says why. Use a clearer name or a test, or explain it in the pull request.
- **Add a changeset** if the change affects people who use the package: run `pnpm changeset` and follow the [versioning policy](packages/kemptlint/README.md#versioning).
- **Use [Conventional Commits](https://www.conventionalcommits.org)** for the pull request's title and your commits, such as `fix: read a manifest with a byte order mark`.

Before you open it, run:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm publint
```

For a change to the site, also run its own `typecheck`, `build` and `test`.

## Using AI

AI tools are welcome, and much of this project is written with them. If you use one:

- Say so in the pull request, and what you used it for.
- Read and understand every line, and be ready to explain it.
- Run the checks yourself, and only report results you've seen.
- Answer review questions yourself. Don't paste in a tool's reply.

## What happens next

The maintainer approves each CI run for outside contributors, so checks won't start straight away. Vercel's check fails on pull requests from forks. That's expected, and it doesn't block merging.

Reviews happen when there's time, and there's no promised turnaround. The maintainer may ask for changes, push small fixes to your branch, or decline the pull request.

Contributions are released under the [MIT License](LICENSE).
