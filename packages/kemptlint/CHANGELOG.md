# kemptlint

## 0.2.2

### Patch Changes

- 581d52c: `init` now stops before changing anything if it would remove a config key from a symlinked `package.json` whose target has uncommitted changes, because git couldn't restore it.
- 95b636b: `init` now stops before changing anything if it would overwrite a `lint` or `format` script that isn't committed, because git couldn't restore it.
- ffe964e: kemptlint now supports oxfmt 0.85 as well as 0.84, and `init` installs 0.85. A repo on 0.84 can stay there.
- 813cd54: kemptlint now supports oxlint 1.100 as well as 1.99, and `init` installs 1.100. A repo on 1.99 can stay there.

## 0.2.1

### Patch Changes

- 4330593: `init` now stops before changing anything and names the file and field if `workspaces`, `scripts` or `packageManager` has the wrong type in `package.json`. It also checks the scripts in each workspace package.
- 86e2366: `init` now stops before changing anything if a `package.json` is invalid, and names the file, where it used to crash with a stack trace. It also reads a `package.json` that starts with a byte order mark.
- b6a9e1e: `init` now reads `pnpm-workspace.yaml` with a YAML parser, so it no longer misses packages listed with an anchor, an alias, a `#` inside quotes, or other valid YAML it used to misread. If the file is invalid, `init` stops before changing anything and says why, where it used to skip packages without a word. This adds the `yaml` package as a dependency (about 1.3 MB installed).

## 0.2.0

### Minor Changes

- fb663c4: With Biome, `T[]`, not `Array<T>` now holds for every element type. Biome's own rule skips unions, intersections, objects, functions, constructors, mapped and conditional types, `infer`, `keyof` and `readonly`, so `kemptlint/biome` adds a plugin that catches them. After updating, `biome check --write --unsafe` rewrites the ones it finds, but deletes comments inside the brackets, and Biome's own fix gets `ReadonlyArray<string>[]` wrong (see the README). Biome can't turn the plugin off, but a `biome-ignore lint/plugin/array-syntax` comment ignores a line.
- fb6c842: Trailing commas no longer follow the last function argument or parameter: Biome, oxfmt and Prettier now use `es5` instead of `all`. Other multi-line lists, such as arrays, objects, imports and exports, keep theirs. After updating, run `format`.

## 0.1.1

### Patch Changes

- 37412a9: With Biome, `format` no longer damages front matter in Markdown files. In 0.1.0 it turned a single line of front matter into a heading and broke the indentation of YAML lists. Restore any damaged files from git, then run `format` again. This changes formatting, which would normally be a minor version. It's a patch so that repos on `^0.1.0` get the fix.
- 37412a9: `init` names the oxlint and oxfmt configs `.mts` unless `package.json` says `"type": "module"`. In a repo with no type, Node printed a warning about them on every run. If you have that warning, rename `oxlint.config.ts` and `oxfmt.config.ts` to `.mts`.
