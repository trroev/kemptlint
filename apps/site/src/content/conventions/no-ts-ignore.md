---
title: No `@ts-ignore`
description: Why kemptlint bans `@ts-ignore`, what to write instead, and the Rule that catches it in each Toolchain.
mistake: "@ts-ignore"
---

`@ts-ignore` hides every type error on the next line, not only the one you meant. It also stays quiet once that error is gone, so it's still there to hide the next one. Fix the error if you can. If you can't, write `@ts-expect-error` and say why. TypeScript then tells you when there's nothing left to hide, and you can delete it.
