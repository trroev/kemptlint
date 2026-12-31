type User = { name: string }

export const toUser = (value: unknown): User => {
  if (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof value.name === "string"
  ) {
    return { name: value.name }
  }
  throw new TypeError("The value isn't a user")
}
