export const size = (n: number): string =>
  n > 100 ? "large" : n > 10 ? "medium" : "small"
