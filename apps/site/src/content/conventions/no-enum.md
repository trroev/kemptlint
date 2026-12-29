---
title: No `enum`
description: Why kemptlint bans `enum` in TypeScript, what to write instead, and which Toolchains catch it.
mistake: enum Color
---

An `enum` is one of the few parts of TypeScript that isn't only types. It compiles to an object that exists at run time, so a tool that just strips types can't handle it. A union of string literals says the same thing, takes a plain string, and is gone once compiled. When you need the values at run time, use an `as const` object.
