import type { FC } from "react"

type Props = { name: string }

export const Greeting: FC<Props> = ({ name }) => <p>Hello {name}</p>
