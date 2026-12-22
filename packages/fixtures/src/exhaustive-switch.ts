export const label = (kind: "a" | "b"): string => {
  let text = "none"
  switch (kind) {
    case "a":
      text = "first"
      break
  }
  return text
}
