---
title: Exported functions in `.ts` files declare their return type
description: Why kemptlint wants a return type on every exported function, and which Toolchains check it.
mistake: "(value: number)"
---

Without a return type, whatever a function happens to return becomes its type. Change the code inside and the type can change with it, and the errors show up in the files that call it. Declare the return type on every exported function, and the error is in the function you're editing. A function you don't export can do without. So can a component, which is why `.tsx` files are left out.
