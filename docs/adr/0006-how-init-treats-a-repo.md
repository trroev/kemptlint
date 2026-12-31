# How `init` treats an existing repo

`init` edits repos it knows nothing about, so it never destroys what git can't restore, never guesses quietly, and says what it left alone. These choices in `packages/kemptlint/src` follow from that:

## Files and git

- It asks before deleting config, and refuses if git has no committed, unmodified copy.
- For a symlinked `package.json`, it checks the file the link points to, because that's what it edits. For symlinked config it checks the link, because that's what it deletes.
- A `lint` or `format` script is overwritten only if it runs the replaced tools and nothing else. Otherwise it stays, and `init` prints what to add.
- It refuses to overwrite a script that differs from the one in the last commit. It compares the script and not the whole `package.json`, because uncommitted changes elsewhere in the file aren't lost.
- Config is searched for in what git doesn't ignore, plus each package's own folder. `node_modules` is filtered out again, because git lists it in a repo with no `.gitignore`. Without git, it walks the folders.
- It stops if `pnpm-workspace.yaml` isn't valid YAML, isn't a map, or has a `packages` that isn't a list of patterns, because carrying on would silently miss packages. The `yaml` package's warnings count as errors, because it only warns about an unquoted `!packages/a`, which pnpm rejects. The package's limit on aliases is off, because it guards against untrusted files and this one is the user's own.
- It stops if any `package.json` it reads isn't valid JSON or isn't an object, and names the file, because carrying on could crash after it has written some files. A leading byte order mark is accepted, as npm does, and stays when `init` edits the file, though `npm install` removes it from the root one. pnpm accepts one only in a workspace package, so with one in the root its install fails, and `init` stops there.

## Versions

- A spec such as `catalog:` says nothing about the version, so it counts as supported.
- Packages are installed as `~2.6.10` or `^10.4.0`. That's the peer range, in the form package managers save unchanged. When the range covers several minors of one major, only the newest is installed, such as `~0.85.0`, so that new repos don't start on an old one. A repo already on another supported minor keeps it.
- ESLint on TypeScript 7 uses Microsoft's aliases: linters import TypeScript 6 as `typescript`, and `tsc` stays on 7.
- With `--no-install`, it doesn't ask about those aliases, because it only prints the command.
- Yarn gets `-W` only on version 1, which needs it at a workspace root. Later versions reject it.

## tsconfig

- `kemptlint/tsconfig` is skipped for CommonJS, because `verbatimModuleSyntax` rejects ordinary `export` there. With a `node*` module mode, that depends on the `type` of the package each file is in. With no `module`, TypeScript 5 emits CommonJS for its default target.
- A re-run offers the tsconfig only if it can edit one. The advice for other cases was given the first time.
- An empty tsconfig is valid, and parses to `undefined`.
- oxlint follows TypeScript 7, so `init` lists the options TypeScript 7 removed, each with the values it rejects and a fix.

## Starting up

- `cli.ts` checks the Node version before it loads anything else, so an old Node gets a message and not a crash.
- `parseArgs` throws a `TypeError` for a bad flag. Only that error is shown as usage help.
- `own-package.ts` finds the package folder as `..`, which holds from both `src` and `dist`.
- An `InitError` is a reason to stop that the user can act on, so it's shown without a stack trace.
