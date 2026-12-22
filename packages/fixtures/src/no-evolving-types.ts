export const read = (isReady: boolean): unknown => {
  let value
  if (isReady) {
    value = 1
  }
  return value
}
