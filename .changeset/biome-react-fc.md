---
"kemptlint": minor
---

With Biome, `React.FC` and `React.FunctionComponent` are now reported, as oxlint and ESLint already do. Biome's own rule catches only `FC` and `FunctionComponent` imported by name, so `kemptlint/biome` adds a plugin for the rest. After updating, type the props instead, as in `({ name }: Props)`. Biome can't turn the plugin off, but a `biome-ignore lint/plugin/no-react-fc` comment ignores a line.
