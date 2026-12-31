type Status = "paid" | "failed" | "refunded"

export const colorOf = (status: Status): string | undefined => {
  switch (status) {
    case "paid":
      return "green"
    case "failed":
      return "red"
  }
}
