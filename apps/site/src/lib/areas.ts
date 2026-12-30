export const AREAS = [
  { href: "/docs/getting-started/", id: "docs", title: "Docs" },
  { href: "/conventions/", id: "conventions", title: "Conventions" },
] as const

type Area = (typeof AREAS)[number]["id"]

export const areaOf = (route: string): Area | undefined =>
  AREAS.find(({ id }) => route.split("/")[0] === id)?.id
