---
"kemptlint": minor
---

With Biome, a `switch` over a union that misses a case is now reported even if it has a `default`, as oxlint and ESLint already do. After updating, add the cases it lists. `biome check --write --unsafe` adds them for you, but gives them the same result as `default`, so check that it's right for each one.

Biome's `noUselessSwitchCase` is now off, because it asks you to remove those cases again.
