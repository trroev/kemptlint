---
title: No `enum`
description: Why kemptlint bans `enum` in TypeScript, what to write instead, and which Toolchains catch it.
mistake: enum Color
---

An `enum` isn't only a type. It compiles to an object, so Node can't run the file by just stripping its types. It's also awkward to use: when `Color.Red` is `"red"`, you still can't pass `"red"` as a `Color`. A union of string literals takes the plain string and leaves nothing behind once compiled. When you need the values at run time, use an `as const` object.
