import { useEffect, useState } from "react"

type Props = { first: string; last: string }

export const FullName = ({ first, last }: Props) => {
  const [name, setName] = useState("")
  useEffect(() => {
    setName(`${first} ${last}`)
  }, [first, last])
  return <p>{name}</p>
}
