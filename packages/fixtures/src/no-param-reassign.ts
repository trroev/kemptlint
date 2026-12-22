export const clamp = (value: number): number => {
  if (value < 0) {
    value = 0
  }
  return value
}
