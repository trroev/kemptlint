---
title: A `switch` over a union handles every case
description: Why kemptlint wants a `switch` to handle every member of a union, and the Rule that checks it in each Toolchain.
mistake: switch (status)
---

When you add a member to a union, every `switch` over it may need a new case. If one is missing, the `switch` does nothing and the code carries on. TypeScript only notices in some places, such as a function that has to return a value. In the example below it's fine with the missing `"refunded"`, because the function may return `undefined`. With this Convention, lint lists every `switch` you still have to update.
