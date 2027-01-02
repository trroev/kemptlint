type Trip = {
  from: string
  to: string
  adults: number
  children: number
}

export const book = ({ from, to, adults, children }: Trip): string =>
  `${from} to ${to}, ${adults} + ${children}`
