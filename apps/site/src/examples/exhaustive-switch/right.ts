type Status = "paid" | "failed" | "refunded"

export const colorOf = (status: Status): string => {
  switch (status) {
    case "paid":
      return "green"
    case "failed":
      return "red"
    case "refunded":
      return "gray"
  }
}
