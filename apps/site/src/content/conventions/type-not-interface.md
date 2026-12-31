---
title: "`type`, not `interface`"
description: Why kemptlint writes object types with `type`, and the Rule that catches `interface` in each Toolchain.
mistake: interface User
---

For most object types either works, so this is mainly about using one. `type` can also name a union or a tuple, which `interface` can't, so it covers more. It's also stricter: two interfaces with the same name quietly merge into one, while two types with the same name are an error. `interface` does have two advantages. Only an `interface` can add to a library's types, so turn the Rule off for that line. And extending one can be faster to type-check than a large `&` intersection, so keep object types flat.
