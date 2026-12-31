---
title: No `React.FC`
description: Why kemptlint bans `React.FC`, how to type a component instead, and the Rule for it in each Toolchain.
mistake: FC<Props>
---

A component is just a function, and only its props need a type. `React.FC` types the whole function instead, so there's one more thing to import and to read. It also can't describe a generic component. Put the type on the props, as in `({ name }: Props)`, and TypeScript works out the rest.
