import { chunk } from "not-in-package-json"

export const pairs = (items: string[]): string[][] => chunk(items, 2)
