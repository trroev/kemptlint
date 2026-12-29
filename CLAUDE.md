# kemptlint

Work is tracked in GitHub issues. The design decisions are indexed in the closed wayfinder map, issue #1, and each linked ticket holds the detail. `docs/brief.md` is the original brief; where the map's decisions differ, the map wins.

## No comments

Lint fails on any new code comment. Record a decision in `docs/adr/` and a workaround in an issue. Before changing something that looks odd, check `docs/adr/` for the reason. After removing an old comment, run `pnpm comments:prune`. See `docs/adr/0002-no-comments-in-this-repo.md`.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Domain docs

Single context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
