---
title: Shared tsconfig
description: The five strictness flags in kemptlint/tsconfig, and when init adds it.
---

## The flags

`kemptlint/tsconfig` turns on five strictness flags. It's optional, works with every Toolchain and needs TypeScript 5.8 or newer.

```json
{
  "extends": "kemptlint/tsconfig"
}
```

- **`strict`** rejects unchecked `null`, implicit `any` and the rest of TypeScript's strict family.
- **`noUncheckedIndexedAccess`** rejects using `items[0]` as if it can't be `undefined`.
- **`verbatimModuleSyntax`** rejects importing a type without `import type`.
- **`erasableSyntaxOnly`** rejects `enum`, `namespace` with values, and constructor parameter properties.
- **`noImplicitOverride`** rejects overriding a method without `override`.

A library can also turn on `isolatedDeclarations` itself, which makes it declare the types of its exports.

## What init does

[`init`](/docs/getting-started/) adds it to `extends` in the `tsconfig.base.json` or `tsconfig.json` at the root. Options you've set there still win, and `init` lists the ones that turn a flag off.

- **With no tsconfig at the root**, or one that only holds references, it prints the line for you to add.
- **In a CommonJS package**, it skips the tsconfig, because `verbatimModuleSyntax` doesn't work there.
- **With TypeScript older than 5.8**, it skips it too.

To leave it out, pass [`--no-tsconfig`](/docs/cli/#choose-what-it-adds).
