export type Item<T> = T extends Array<infer TItem> ? TItem : never
