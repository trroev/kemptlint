---
"kemptlint": minor
---

With Biome, `T[]`, not `Array<T>` now holds for every element type. Biome's own rule skips unions, intersections, objects, functions, constructors, mapped and conditional types, `infer`, `keyof` and `readonly`, so `kemptlint/biome` adds a plugin that catches them. After updating, `biome check --write --unsafe` rewrites the ones it finds, but deletes comments inside the brackets, and Biome's own fix gets `ReadonlyArray<string>[]` wrong (see the README). Biome can't turn the plugin off, but a `biome-ignore lint/plugin/array-syntax` comment ignores a line.
