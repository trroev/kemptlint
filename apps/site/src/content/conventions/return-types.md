---
title: Exported functions in `.ts` files declare their return type
description: Why kemptlint wants a return type on every exported function, and which Toolchains check it.
mistake: "(value: number)"
---

Other files rely on what an exported function returns. If TypeScript infers the type, a change inside the function can change it without a word, and the errors show up in the files that call it. If you write it down, the error is in the function you're editing. A function that isn't exported can do without. So can a component, which is why `.tsx` files are left out.
