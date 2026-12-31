---
title: No `@ts-ignore`
description: Why kemptlint bans `@ts-ignore`, what to write instead, and the Rule that catches it in each Toolchain.
mistake: "@ts-ignore"
---

`@ts-ignore` hides every type error on the next line, and it stays quiet when there's nothing left to hide. A new mistake on that line then goes unreported too. Fix the error if you can. If you can't, use `@ts-expect-error` and say why. It also hides whatever is on the line, but TypeScript reports the comment itself once the error is gone, so you know when to delete it.
