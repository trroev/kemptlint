const load = (id: number): Promise<number> => Promise.resolve(id)

export const loadNext = (): Promise<string> =>
  load(1).then((id) => load(id).then((next) => `Next: ${next}`))
