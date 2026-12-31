---
title: A `switch` over a union handles every case
description: Why kemptlint wants a `switch` to handle every member of a union, and the Rule that checks it in each Toolchain.
mistake: switch (status)
---

When you add a member to a union, every `switch` over it may need a new case. Miss one, and the new member goes to `default`, or nothing happens at all. TypeScript doesn't always notice: the example below is fine with the missing `"refunded"`, because the function may return `undefined`. Write a case for every member and leave out `default`. Lint can then point to each `switch` you still have to update.
