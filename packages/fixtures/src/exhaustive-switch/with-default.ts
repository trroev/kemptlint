export const label = (kind: "a" | "b"): string => {
  switch (kind) {
    case "a":
      return "first"
    default:
      return "other"
  }
}
