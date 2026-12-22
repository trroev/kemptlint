type User = { name: string }

export const nameOf = (user: User): string => user?.name
