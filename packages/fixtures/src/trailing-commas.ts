export const user = {
  name: "Ada",
  born: 1815
}

export const fullName = (
  firstName: string,
  middleName: string,
  lastName: string,
): string => [firstName, middleName, lastName].join(" ")

export const ada = fullName(
  "Augusta Ada, Countess of Lovelace",
  "King",
  "born Augusta Ada Byron",
)
