type User = { name: string }

export const toUser = (value: unknown): User => value as User
