---
title: No unsafe `as`
description: Why kemptlint bans `as` when it narrows a type, what to do instead, and the Rule that catches it in each Toolchain.
mistake: as User
---

`as` can tell TypeScript that a value has a more specific type than it can prove. Nothing checks that when the code runs, so if the data is different, the error can turn up later, far from the `as`. Check the value instead, and TypeScript works out the type from your checks. For data from outside, such as an API response, a schema library can do the checking. `as const` is fine, because it doesn't claim anything TypeScript can't see.
