---
title: No unsafe `as`
description: Why kemptlint bans `as` when it narrows a type, what to do instead, and the Rule that catches it in each Toolchain.
mistake: as User
---

With `as` you can claim a type that TypeScript can't confirm, and nothing checks it when the code runs. If the data turns out to be different, the error can show up far from the `as` that caused it. Check the value instead, and TypeScript works out the type from your checks. For data from outside, such as an API response, a schema library can do that for you. `as const` is fine, because it doesn't claim anything TypeScript can't see.
