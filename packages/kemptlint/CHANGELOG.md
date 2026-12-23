# kemptlint

## 0.1.1

### Patch Changes

- 37412a9: With Biome, `format` no longer damages front matter in Markdown files. In 0.1.0 it turned a single line of front matter into a heading and broke the indentation of YAML lists. Restore any damaged files from git, then run `format` again. This changes formatting, which would normally be a minor version. It's a patch so that repos on `^0.1.0` get the fix.
- 37412a9: `init` names the oxlint and oxfmt configs `.mts` unless `package.json` says `"type": "module"`. In a repo with no type, Node printed a warning about them on every run. If you have that warning, rename `oxlint.config.ts` and `oxfmt.config.ts` to `.mts`.
