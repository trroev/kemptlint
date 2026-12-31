---
title: Generics are named `T` or `TName`
description: Why kemptlint starts the names of generics with `T`, and which Toolchains check it.
mistake: <Item>
---

In the middle of a function, `Item` could be a type parameter or a type from another file, and you have to go and look. The `T` in `TItem` tells you straight away. When there's only one and its meaning is obvious, a bare `T` is enough. When there are several, give each a name, such as `TData` and `TError`.
