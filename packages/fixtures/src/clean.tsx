"use client"

import type { ReactNode } from "react"

import { useState } from "react"

type CounterProps = { children: ReactNode; initialCount: number }

export const Counter = ({ children, initialCount }: CounterProps) => {
  const [count, setCount] = useState(initialCount)

  return (
    <section>
      {count > 0 ? <p>Clicked {count} times</p> : null}
      <button onClick={() => setCount(count + 1)} type="button">
        {children}
      </button>
    </section>
  )
}
