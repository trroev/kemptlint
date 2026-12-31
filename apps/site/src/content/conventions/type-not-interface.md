---
title: "`type`, not `interface`"
description: Why kemptlint writes object types with `type`, and the Rule that catches `interface` in each Toolchain.
mistake: interface User
---

A `type` can name an object, a union or a tuple. An `interface` can't name a union, so using it for objects leaves you with two ways to write a type. Two interfaces with the same name in one file also merge without a warning, while a second `type` with that name is an error. Write them all with `type`. The one exception is adding to a library's own types: only an `interface` can do that, so turn the Rule off there.
