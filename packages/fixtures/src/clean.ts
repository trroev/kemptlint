import type { ReactNode } from "react"

import { useState } from "react"

import { basename, join } from "node:path"

export type Shape = { kind: "circle" } | { kind: "square" }

export const isRound = (shape: Shape): boolean => {
  switch (shape.kind) {
    case "circle":
      return true
    case "square":
      return false
    default:
      return shape satisfies never
  }
}

export const first = <TItem>(items: TItem[]): TItem | undefined => items[0]

export const used: [typeof useState, typeof join, typeof basename, ReactNode] =
  [useState, join, basename, null]
