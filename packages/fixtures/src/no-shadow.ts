const name = "Ada"

export const greet = (names: string[]): string[] =>
  names.map((name) => `Hello ${name}`)

export const hero = name
