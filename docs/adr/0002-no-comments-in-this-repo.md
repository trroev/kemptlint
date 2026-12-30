# No comments in this repo

Comments here had started to excuse workarounds and repeat the code, and agents copied both. So code carries no comments: a decision goes in an ADR, a workaround goes in an issue, and anything else goes in a better name or a test.

ESLint enforces it with one local rule in `packages/kemptlint/comments.config.js`, beside Biome, which lints everything else. The rule covers TypeScript, JavaScript, CSS, Astro, GritQL, shell and YAML. The comments that were left are counted per file in `eslint-suppressions.json`. A new comment fails lint, and so does deleting one without lowering the count (`pnpm comments:prune`), so the counts only go down.

## Considered options

- **A Biome rule or GritQL plugin.** Rejected because Biome 2.6 has no such rule, and its GritQL can't match comments.
- **ESLint's and oxlint's `no-warning-comments` with an empty term**, which matches every comment. Rejected because it's an undocumented side effect, and neither tool would read shell or YAML with it.

## Consequences

- A suppression such as `biome-ignore` is a comment, and counts as one. `eslint-disable` can't get past the rule either, because inline config is off.
- In shell, YAML, Astro and GritQL only comments on their own line count, because telling an inline `#` or `//` from text needs a parser for each. So the version after a pinned action (`# v7.0.1`), which Renovate updates, is allowed.
- Shebangs are allowed. `packages/fixtures` and the site's examples aren't checked, because one for `@ts-ignore` has to hold one.
- `<!-- coverage:start -->` in the README is a marker that a script reads. Markdown isn't checked.
