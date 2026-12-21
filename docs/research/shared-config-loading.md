# How each toolchain loads config shared through npm

Research for [#2](https://github.com/trroev/kemptlint/issues/2). Gathered 2026-12-21 from each tool's docs, changelog and source at the versions below. "Source:" marks a claim read from code rather than docs; nothing here was run.

## Versions checked

| Tool | Version | Published | Source |
| --- | --- | --- | --- |
| Biome (`@biomejs/biome`) | 2.6.11 | 2026-12-12 | https://registry.npmjs.org/@biomejs/biome |
| oxlint | 1.99.0 | 2026-12-21 | https://registry.npmjs.org/oxlint |
| oxfmt | 0.84.0 | 2026-12-21 | https://registry.npmjs.org/oxfmt |
| ESLint | 10.17.0 | 2026-12-11 | https://registry.npmjs.org/eslint |
| Prettier | 3.10.3 | 2026-12-14 | https://registry.npmjs.org/prettier |

## Summary

| | Config formats | Share mechanism | Specifier for a shared config | Plugins inside the shared package | Shared package must be a direct dep? |
| --- | --- | --- | --- | --- | --- |
| Biome | JSON/JSONC only | `extends` array, or a `biome-manifest.json` (2.6+) | `pkg/configs/<name>` (manifest) or a `pkg/<subpath>` export | `resolutionKind: "config"` paths, or `pkg/<rule>` / `pkg/presets/<name>` | Yes: resolved from the working directory |
| oxlint | JSON/JSONC, or `oxlint.config.ts` | JSON: `extends` file paths. TS: `extends` imported objects | JSON: a file path (e.g. `./node_modules/pkg/x.json`). TS: any `import` | `jsPlugins` by package name or absolute path | TS: yes (import). JSON path into `node_modules`: yes |
| oxfmt | JSON/JSONC, or `oxfmt.config.ts` | No `extends`. TS config can import and spread | TS: any `import` | n/a | TS: yes (import) |
| ESLint | JS/TS only (`eslint.config.*`) | `import` + `defineConfig({ extends })` | Any `import` (package root or subpath) | Imported as objects by the shared package | Shared config: yes. Its plugins: no, they can be its own `dependencies` |
| Prettier | JSON, YAML, TOML, JSON5, JS/TS, `package.json` key | String reference to a package, or import + spread | String: anything `require`/`import` resolves. JS: any `import` | Import plugin objects in the shared config | Shared config: yes. Imported plugins: no. String plugins: yes |

## Biome 2.6

**Config files.** `biome.json`, `biome.jsonc`, `.biome.json`, `.biome.jsonc`; no JS/TS config. Looked up in the cwd, then parent folders, then home. https://biomejs.dev/guides/configure-biome/

**`extends`.** Type `"//" | string[]`. The array takes relative paths or installed package specifiers, e.g. `["./common.json", "@org/shared-configs/biome"]`. Configs merge left to right and the extending file applies last. Single-value options: later wins. List options: entries are combined. `"//"` extends the project-root config from a nested one. https://biomejs.dev/reference/configuration/

Since 2.6.2, extends can go up to ten levels deep, and resolving multiple versions of one extended package is an error. https://github.com/biomejs/biome/blob/main/packages/%40biomejs/biome/CHANGELOG.md (2.6.2, #11432)

Paths and globs inside an extended config resolve from the directory of the *extending* config, not the shared file's. https://biomejs.dev/guides/configure-biome/

**Packaging a config, two ways.**

1. **Manifest (Biome 2.6+).** Ship `biome-manifest.json` with `version` and a `configs` map, list it in `files`, and point the `biome` export condition at it (`"exports": { "biome": "./biome-manifest.json" }`). Consumers write `"extends": ["@org/pkg/configs/strict"]`. https://biomejs.dev/guides/publish-packages/. The changelog puts this under 2.6.2 and says bare package entries aren't supported: you must name `pkg/rule`, `pkg/presets/x` or `pkg/configs/x`. https://github.com/biomejs/biome/blob/main/packages/%40biomejs/biome/CHANGELOG.md (2.6.2, #11408)
2. **Direct export (works before 2.6).** Map an `exports` subpath to a JSON file, e.g. `"./biome": "./biome.json"`, and extend `"@org/shared-configs/biome"`. https://biomejs.dev/guides/publish-packages/. Since 2.0.6 the `biome` and `default` condition names are accepted in that export. https://github.com/biomejs/biome/blob/main/packages/%40biomejs/biome/CHANGELOG.md (2.0.6, #6517)

A specifier that starts with `.` or ends in `.json`/`.jsonc` is treated as a relative path, and Biome does not search `node_modules/` for it. https://biomejs.dev/guides/publish-packages/

**Where packages resolve from.** "Biome resolves `@org/shared-configs` from the working directory." For the language server, that is the project root. https://biomejs.dev/guides/publish-packages/. So the package has to be resolvable from the consumer's root, which in practice means a direct (dev)dependency.

**Plugins (GritQL and JS) in a shared config.**
- By default a plugin path in an extended config resolves from the *extending* config's directory. A shared config that ships its own plugin files must use `{ "path": "./x.grit", "resolutionKind": "config" }`. https://biomejs.dev/reference/configuration/ and https://biomejs.dev/linter/plugins/. Added in 2.6.2. https://github.com/biomejs/biome/blob/main/packages/%40biomejs/biome/CHANGELOG.md (2.6.2, #10711)
- Alternatively, publish rules through the manifest's `plugins.rules` / `plugins.presets` and load them as `"<pkg>/<rule>"` or `"<pkg>/presets/<name>"`. https://biomejs.dev/guides/publish-packages/
- A plugin entry's `includes` globs still resolve from the consumer's `biome.json` directory. https://biomejs.dev/linter/plugins/
- JS plugins are a "Developer Preview": "Breaking changes can happen in patch releases." https://biomejs.dev/linter/plugins/

**Consumer overrides.**
- Rules: set the rule in the consumer's `linter.rules`, which applies after the extended configs. https://biomejs.dev/reference/configuration/
- Per path: `overrides[]` with `includes` globs. The last matching entry wins for a single-value setting. `overrides[].plugins` *adds* plugins for matching files, on top of the top-level ones. https://biomejs.dev/reference/configuration/
- Plugin diagnostics: severity is set inside the plugin code. The docs describe no config switch to turn a plugin off or change its severity, only `biome-ignore lint/plugin/<name>` suppressions. https://biomejs.dev/linter/plugins/. Combined with "list options combine" above, a consumer can't drop a plugin a shared config added.

## oxlint 1.x

**Config files.** `.oxlintrc.json`, `.oxlintrc.jsonc`, `oxlint.config.ts`, `oxlint.config.mts`. One per directory, and JSON and TS configs can't coexist. TS configs need Node 22.18+ or 24+ and the npm `oxlint` package, not the standalone binary. https://oxc.rs/docs/guide/usage/linter/config.html. `oxlint.config.ts` landed in 1.43.0 and `extends` inside it in 1.44.0. https://github.com/oxc-project/oxc/blob/main/apps/oxlint/CHANGELOG.md

**`extends`: two different shapes.**
- `.oxlintrc.json`: an array of *file paths* resolved relative to the declaring config. "Package imports are not supported in this format." https://oxc.rs/docs/guide/usage/linter/nested-config.html. Source: a string with no `.` is rejected as an unsupported named config ("Oxlint does not support ESLint shared configs"). Any other string is joined to the config's directory and read as a file, so `"./node_modules/<pkg>/oxlint.json"` is a valid path. https://github.com/oxc-project/oxc/blob/main/crates/oxc_linter/src/config/config_builder.rs
- `oxlint.config.ts`: `extends` must be an array of config *objects*; strings are rejected. Import them from a package. https://oxc.rs/docs/guide/usage/linter/nested-config.html and Source: https://github.com/oxc-project/oxc/blob/main/apps/oxlint/src/js_config.rs

**What is inherited.** "Only `rules`, `plugins`, and `overrides` can be extended." The `plugins` lists of the whole chain are unioned. A config that omits `plugins` re-adds the defaults; `"plugins": []` keeps exactly the extended set. https://oxc.rs/docs/guide/usage/linter/nested-config.html. Source: in the merge, `settings`, `env` and `globals` come only from the extending config. `jsPlugins` and `categories` are combined. The extended config's `overrides` come first and the extending config's after. https://github.com/oxc-project/oxc/blob/main/crates/oxc_linter/src/config/oxlintrc.rs

Nested configs are not merged automatically: each file uses its nearest config, which must `extends` the parent explicitly. https://oxc.rs/docs/guide/usage/linter/nested-config.html

**JS plugins (`jsPlugins`).** Entries are a path or package name, or `{ name, specifier }` to alias. Paths resolve relative to the config file. Rules are named `pluginName/rule`. The API is ESLint v9+-compatible, with no custom parsers (Vue/Svelte) and no type-aware rules. https://oxc.rs/docs/guide/usage/linter/js-plugins.html. JS plugins are alpha (promoted in 1.55.0) and "not subject to semver". https://oxc.rs/docs/guide/usage/linter/config.html and https://github.com/oxc-project/oxc/blob/main/apps/oxlint/CHANGELOG.md

Source, on how a shared package's plugins resolve:
- Each `jsPlugins` entry resolves against its owning config's directory, using `module-sync`/`node`/`import` conditions. https://github.com/oxc-project/oxc/blob/main/crates/oxc_linter/src/config/config_builder.rs
- A JSON file loaded via `extends` gets its *own* directory, so a shared `.oxlintrc.json` under `node_modules/<pkg>/` resolves its plugins from inside the package. https://github.com/oxc-project/oxc/blob/main/crates/oxc_linter/src/config/oxlintrc.rs
- Objects passed to a TS config's `extends` get the *consumer's* config directory, since they are set recursively from the root. https://github.com/oxc-project/oxc/blob/main/crates/oxc_linter/src/config/oxlintrc.rs
- Relative `jsPlugins` specifiers inside such objects are a hard error: "Use a package name … or an absolute path instead." https://github.com/oxc-project/oxc/blob/main/crates/oxc_linter/src/config/config_builder.rs (added in 1.44.0, #18944)

**Consumer overrides.** Set a rule to `"off"`/`"allow"`, or a category to `"off"`. Per path: `overrides[]` with `files`/`excludeFiles`, plus `rules`, `env`, `globals`, `plugins`, `jsPlugins`. https://oxc.rs/docs/guide/usage/linter/config.html and https://oxc.rs/docs/guide/usage/linter/config-file-reference.html. The extending config's rules win over extended ones. https://oxc.rs/docs/guide/usage/linter/config-file-reference.html

## oxfmt 0.x

**Config files.** `.oxfmtrc.json`, `.oxfmtrc.jsonc`, `oxfmt.config.ts`, `oxfmt.config.mts`. JSON and TS can't coexist. `-c` also takes `.js/.mjs/.cjs/.cts`. The nearest config to each file wins. https://oxc.rs/docs/guide/usage/formatter/config.html

**Sharing.** The docs describe no `extends` and no sharing mechanism. https://oxc.rs/docs/guide/usage/formatter/config.html. Source: the `Oxfmtrc` schema has no `extends` field. https://github.com/oxc-project/oxc/blob/main/apps/oxfmt/src/core/oxfmtrc.rs. The only route is a TS/JS config that `import`s an object from a package and spreads it: ordinary module code, not a documented oxfmt feature.

**Per path.** `overrides[]` with `files`, optional `excludeFiles`, and `options`. Globs resolve from the config file's directory. https://oxc.rs/docs/guide/usage/formatter/config.html

**Stability.** Still 0.x (0.84.0), and the changelog shows weekly releases. https://github.com/oxc-project/oxc/blob/main/apps/oxfmt/CHANGELOG.md

## ESLint 10 (flat config)

**Config files.** Only `eslint.config.{js,mjs,cjs,ts,mts,cts}`; JS wins over TS when both exist. TS on Node needs `jiti` ≥ 2.2.0, or Node ≥ 22.13 with `--experimental-strip-types` plus the `unstable_native_nodejs_ts_config` flag. https://eslint.org/docs/latest/use/configure/configuration-files. v10 removed eslintrc entirely, looks for the config from each linted file's directory upward, and needs Node 20.19+, 22.13+ or 24+. https://eslint.org/docs/latest/use/migrate-to-10.0.0

**`extends`.** `defineConfig()` from `eslint/config` lets any config object carry `extends`: an array of config objects, arrays, or `"plugin/config"` strings (the plugin must be declared in `plugins`). Pair it with `files`. https://eslint.org/docs/latest/use/configure/configuration-files. `defineConfig` and `extends` arrived in 9.22.0. https://eslint.org/blog/2025/03/eslint-v9.22.0-released/ and https://eslint.org/blog/2025/03/flat-config-extends-define-config-global-ignores/

**Shareable package.** A shareable config is "an npm package that exports a configuration object or array". The consumer imports it and puts it in `extends`. ESLint goes in `peerDependencies` (e.g. `>=10.0.0`); "If your shareable config depends on a plugin or a custom parser, you should specify these packages as `dependencies`." Extra configs are importable by file path, e.g. `eslint-config-myconfig/my-special-config.js`. Shareable configs can't be passed via `--config`. https://eslint.org/docs/latest/extend/shareable-configs

**Plugins.** Because the shared config `import`s plugin objects itself, Node resolves them from the shared package. That is why they can be its `dependencies` and arrive transitively; this is inference from the docs above, which don't state the resolution rule outright. Local rules can ship as an inline plugin object. https://eslint.org/docs/latest/use/configure/plugins

**Consumer overrides.** Later config objects override earlier ones. A later object with `files` and `rules: { x: "off" }` turns a shared rule off for those paths. Patterns are relative to `eslint.config.js`. https://eslint.org/docs/latest/use/configure/configuration-files

## Prettier 3

**Config files.** A `"prettier"` key in `package.json`/`package.yaml`; `.prettierrc` (JSON or YAML); `.prettierrc.{json,yml,yaml,json5,toml}`; `.prettierrc.*`/`prettier.config.*` in `js/mjs/cjs/ts/mts/cts`. Lookup starts at the formatted file and goes up; there is no global config. TS configs need Node ≥ 22.6, and `--experimental-strip-types` before 24.3. https://prettier.io/docs/configuration. TS configs arrived in 3.5.0. https://prettier.io/blog/2025/02/09/3.5.0

**Sharing.** No `extends` field. https://prettier.io/docs/configuration. A config may be just a string naming a package, e.g. `"prettier": "@company/prettier-config"` in `package.json` or a `.prettierrc` containing that string. To change settings, import it in `prettier.config.mjs` and spread it. Prettier goes in `peerDependencies`. https://prettier.io/docs/sharing-configurations. Source: a string config is loaded with `require()` relative to the referencing config file, falling back to `import()`. https://github.com/prettier/prettier/blob/main/src/config/prettier-config/load-external-config.js

**Plugins.** The documented pattern is to import the plugin module in the shared config, put the object in `plugins`, and list the plugin in the shared package's `dependencies`. https://prettier.io/docs/sharing-configurations. String plugin entries are passed to `import()`. https://prettier.io/docs/plugins

Source, for string plugin entries:
- A string starting with `.` is resolved against the *consumer's* resolved config file, even if it came from a shared config. https://github.com/prettier/prettier/blob/main/src/config/resolve-config.js
- A bare name is imported from `process.cwd()`. https://github.com/prettier/prettier/blob/main/src/main/plugins/load-plugin.js

So string plugins in a shared config only work if the consumer can resolve them.

**Per path.** `overrides[]` with required `files` and optional `excludeFiles`, matched relative to the config file's directory. https://prettier.io/docs/configuration

## Implications for kemptlint

Facts that constrain the package layout, not decisions:

- **Every toolchain needs the shared package resolvable from the consumer's root.** Biome resolves from the working directory, oxlint JSON needs a real `node_modules/` path, and ESLint, Prettier and TS configs `import` it. Under pnpm's strict layout that means `kemptlint` (or a per-toolchain config package) is a direct devDependency of the consumer, not just a transitive one.
- **Biome can be pure JSON in one package.** Either use one `exports` subpath per config (works on any Biome 2.x) or a `biome-manifest.json` with `configs` and `plugins` (needs Biome ≥ 2.6, `pkg/configs/<name>` specifiers). GritQL files shipped with a shared config need `resolutionKind: "config"` (≥ 2.6.2) or must go through the manifest. Consumers can't switch an extended plugin off in config, only suppress it inline.
- **oxlint has two viable shapes with different plugin rules.**
  - A JSON file in the package, extended as `./node_modules/kemptlint/…json`. Its `jsPlugins` can be relative to the package.
  - An exported object for `oxlint.config.ts`. Its `jsPlugins` must be package names (resolved from the consumer) or absolute paths, e.g. computed with `import.meta.resolve` in the shared module.
  - Either way, `settings`/`env`/`globals` are not inherited, so anything kemptlint needs there must be written into the consumer's own config by `init`.
- **oxfmt has no inheritance.** `init` either writes the full options into `.oxfmtrc.json` or writes an `oxfmt.config.ts` that imports and spreads an object from the package.
- **ESLint and Prettier take JS modules.** Plugins the shared config imports can be ordinary `dependencies` of the kemptlint package. ESLint and Prettier themselves are `peerDependencies` per their docs.
- **Version floors.**

  | Feature | Needs |
  | --- | --- |
  | Biome manifest | 2.6 |
  | Biome `resolutionKind` | 2.6.2 |
  | oxlint TS config `extends` | 1.44.0 |
  | ESLint `defineConfig`/`extends` | 9.22.0 (v9 is past end of life) |
  | Prettier TS config | 3.5.0 + Node ≥ 22.6 |
  | oxlint TS config | Node 22.18+ or 24+ |

- **Plugin stability is uneven.** Biome JS plugins are a Developer Preview and oxlint JS plugins are alpha; neither is semver-protected. Biome GritQL plugins and ESLint plugins carry no such warning.
