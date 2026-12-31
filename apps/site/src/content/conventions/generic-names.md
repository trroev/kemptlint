---
title: Generics are named `T` or `TName`
description: Why kemptlint starts the names of generics with `T`, and which Toolchains check it.
mistake: <Item>
---

In the middle of a function, `Item` could be a type parameter or a type from another file. With `TItem` you can tell without looking it up. A bare `T` is enough when there's only one and its meaning is obvious. When there are several, give each a name, such as `TData` and `TError`. This is a matter of taste: TypeScript's own handbook uses both `T` and names like `Type`.
