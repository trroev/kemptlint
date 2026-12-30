export const isEven = (n: number): boolean => n === 0 || isOdd(n - 1)

export const isOdd = (n: number): boolean => n !== 0 && isEven(n - 1)
