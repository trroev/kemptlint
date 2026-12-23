type Named = { name: string }

export const people: Array<Named & { age: number }> = [{ age: 36, name: "Ada" }]
