---
title: No `React.FC`
description: Why kemptlint bans `React.FC`, how to type a component instead, and the Rule that catches it in each Toolchain.
mistake: FC<Props>
---

A component is a function, and only its props need a type. Put that type on the parameter and there's nothing to import and less to read. It also works for a generic component, which `React.FC` can't describe. You may have heard that `React.FC` adds `children` to every component. That stopped with the types for React 18, so it's not the reason here.
