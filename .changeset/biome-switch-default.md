---
"kemptlint": minor
---

With Biome, a `switch` over a union that misses a case is now reported even if it has a `default`, as oxlint and ESLint already do. After updating, add the cases it lists. `biome check --write --unsafe` adds them for you, but gives them the same result as `default`, so check that it's right for each one. If a member of the union contains a double quote, add its case by hand: Biome doesn't escape the quote, so its fix breaks the file.

After a type guard function or an `in` check, Biome can ask for a case that can't happen. Adding it is a type error, so put `// biome-ignore lint/nursery/useExhaustiveSwitchCases: reason` above that `switch` instead.

Biome's `noUselessSwitchCase` is now off, because it asks you to remove those cases again. If your `biome.json` turns it on, or sets a level for the whole `complexity` group, `biome check --write --unsafe` can run forever. To prevent that, leave the rule off. If you set a level for the group, add an entry to `overrides` with `"includes": ["**"]` that sets `noUselessSwitchCase` to `"off"`.
