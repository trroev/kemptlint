import type { Convention, RuleList, RuleOptions, Toolchain } from "./shape.ts"

import { isDeepStrictEqual } from "node:util"

import { TOOLCHAINS } from "./shape.ts"

type Json = Record<string, unknown>
type Rules = Record<string, RuleOptions>
type RuleLevels = Record<string, "error" | "off" | ["error", ...unknown[]]>
type ScopedRules = { files: string[]; rules: Rules }
type RulesOff = { files: string[]; rules: string[]; layer?: "next" }

type Plan = {
  base: Json
  format: Json
  scoped: ScopedRules[]
  off: RulesOff[]
}

const TOOLCHAIN_NAMES = {
  biome: "Biome",
  eslint: "ESLint + Prettier",
  oxlint: "oxlint + oxfmt",
} as const satisfies Record<Toolchain, string>

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** Identical values collapse, lists join, and anything else that differs throws. */
const merge = (id: string, a: Json, b: Json): Json => {
  const out: Json = { ...a }
  for (const [key, value] of Object.entries(b)) {
    const current = out[key]
    if (current === undefined || isDeepStrictEqual(current, value)) {
      out[key] = value
    } else if (Array.isArray(current) && Array.isArray(value)) {
      out[key] = [...current, ...value]
    } else if (isObject(current) && isObject(value)) {
      out[key] = merge(id, current, value)
    } else {
      throw new Error(`${id}: disagrees with another convention on ${key}`)
    }
  }
  return out
}

/** One toolchain's part of the list, still in the tool's own rule names. */
const plan = (list: RuleList, toolchain: Toolchain): Plan => {
  const out: Plan = { base: {}, format: {}, off: [], scoped: [] }
  const scopes = new Map<string, string>()

  for (const [id, convention] of Object.entries(list)) {
    const entry = convention[toolchain]
    if ("gap" in entry) {
      continue
    }
    if ("format" in entry) {
      out.format = merge(id, out.format, entry.format)
      continue
    }

    // Without this check, one convention's exemption would turn off the other.
    const scope = JSON.stringify([convention.files, convention.exempt])
    const rules = Object.keys(entry.lint)
    for (const rule of rules) {
      if (scopes.has(rule) && scopes.get(rule) !== scope) {
        throw new Error(
          `${id}: ${rule} is shared by conventions with different file scopes`,
        )
      }
      scopes.set(rule, scope)
    }

    if (convention.files) {
      out.scoped.push({ files: convention.files, rules: entry.lint })
    } else {
      out.base = merge(id, out.base, entry.lint)
    }
    for (const exemption of convention.exempt ?? []) {
      out.off.push({ ...exemption, rules })
    }
  }
  return out
}

/** Biome nests rules by group, and keeps assist actions apart from lint rules. */
const nestBiomeRules = (
  rules: Json | string[],
): { linter?: { rules: Json }; assist?: { actions: Json } } => {
  const linter: Record<string, Json> = {}
  const assist: Record<string, Json> = {}
  const entries = Array.isArray(rules)
    ? rules.map((rule) => [rule, "off"] as const)
    : Object.entries(rules)

  for (const [path, options] of entries) {
    const isAssist = path.startsWith("assist/")
    const [group = "", name = ""] = path.replace("assist/", "").split("/")
    const target = isAssist ? assist : linter
    const level = isAssist ? "on" : "error"
    let value: unknown = { level, options }
    if (options === "off") {
      value = "off"
    } else if (options === true) {
      value = level
    }
    target[group] = { ...target[group], [name]: value }
  }

  return {
    ...(Object.keys(linter).length > 0 && { linter: { rules: linter } }),
    ...(Object.keys(assist).length > 0 && { assist: { actions: assist } }),
  }
}

/** Biome can't parse Tailwind v4's CSS without this. It changes nothing in plain CSS. */
const TAILWIND_CSS = { css: { parser: { tailwindDirectives: true } } }

/** Biome formats front matter as Markdown without this, which breaks it. */
const FRONT_MATTER = { markdown: { parser: { frontmatter: true } } }

/** Biome looks for plugins in the repo that extends the config, unless told otherwise. */
const biomePlugins = (list: RuleList): Json[] =>
  Object.entries(list).flatMap(([id, { biome, exempt, files }]) => {
    if (!("lint" in biome && biome.plugin)) {
      return []
    }
    if (files || exempt) {
      throw new Error(`${id}: a plugin can't be limited to some files`)
    }
    return [{ path: `./${biome.plugin}.grit`, resolutionKind: "config" }]
  })

/** The published `kemptlint/biome` and `kemptlint/biome/next`. */
export const biomeConfigs = (list: RuleList): { base: Json; next: Json } => {
  const { base, format, off, scoped } = plan(list, "biome")
  const { assist, linter } = nestBiomeRules(base)
  const overridesFor = (layer?: "next") =>
    off
      .filter((exemption) => exemption.layer === layer)
      .map(({ files, rules }) => ({
        includes: files,
        ...nestBiomeRules(rules),
      }))

  return {
    base: {
      ...merge("Tailwind CSS", format, TAILWIND_CSS),
      ...FRONT_MATTER,
      plugins: biomePlugins(list),
      linter: {
        // Biome only turns these on itself for versions it can read, so never in a `catalog:` repo.
        domains: { react: "recommended", test: "recommended" },
        rules: { preset: "recommended", ...linter?.rules },
      },
      ...(assist && { assist }),
      overrides: [
        ...scoped.map(({ files, rules }) => ({
          includes: files,
          ...nestBiomeRules(rules),
        })),
        ...overridesFor(),
      ],
    },
    next: {
      linter: { domains: { next: "recommended" } },
      overrides: overridesFor("next"),
    },
  }
}

/**
 * oxlint's own plugins, plus the ones the conventions need, and the groups Biome
 * also has on: React, accessibility and tests. `vitest` covers Jest too.
 */
const OXLINT_PLUGINS = [
  "eslint",
  "typescript",
  "unicorn",
  "oxc",
  "import",
  "promise",
  "react",
  "jsx-a11y",
  "vitest",
]

/** This rule takes a list of names, not an object of options. */
const RESTRICTED_GLOBALS = /^(eslint\/)?no-restricted-globals$/

/** Rules as oxlint and ESLint write them. */
const eslintRules = (rules: Json): RuleLevels =>
  Object.fromEntries(
    Object.entries(rules).map(([rule, options]) => {
      if (options === true) {
        return [rule, "error"]
      }
      if (RESTRICTED_GLOBALS.test(rule) && isObject(options)) {
        const names = Object.entries(options).map(([name, message]) => ({
          message,
          name,
        }))
        return [rule, ["error", ...names]]
      }
      return [
        rule,
        ["error", ...(Array.isArray(options) ? options : [options])],
      ]
    }),
  )

const rulesOff = (rules: string[]): RuleLevels =>
  Object.fromEntries(rules.map((rule) => [rule, "off"]))

/** The published `kemptlint/oxlint`, `kemptlint/oxlint/next` and `kemptlint/oxfmt`. */
export const oxlintConfigs = (
  list: RuleList,
): { base: Json; next: Json; format: Json } => {
  const { base, format, off, scoped } = plan(list, "oxlint")
  const overridesFor = (layer?: "next") =>
    off
      .filter((exemption) => exemption.layer === layer)
      .map(({ files, rules }) => ({
        files,
        rules: rulesOff(rules),
      }))

  return {
    base: {
      // The baseline. Warnings fail the run too, through `--deny-warnings`.
      categories: { correctness: "warn" },
      overrides: [
        ...scoped.map(({ files, rules }) => ({
          files,
          rules: eslintRules(rules),
        })),
        ...overridesFor(),
      ],
      plugins: OXLINT_PLUGINS,
      rules: eslintRules(base),
    },
    format,
    next: { overrides: overridesFor("next"), plugins: ["nextjs"] },
  }
}

/**
 * Prettier would reformat these, and can't parse pnpm's longest keys. A shared config
 * can't ignore files, but it can skip the ones without a `@format` comment.
 */
const UNFORMATTED_LOCKFILES = {
  files: ["pnpm-lock.yaml", "bun.lock"],
  options: { requirePragma: true },
}

type RuleOverride = { files: string[]; rules: RuleLevels }

/** The parts of the ESLint configs that come from the list. `src/eslint` adds the plugins. */
export const eslintParts = (
  list: RuleList,
): {
  rules: RuleLevels
  overrides: RuleOverride[]
  /** What changes in JavaScript files, which are linted without type information. */
  javascript: RuleLevels
  next: RuleOverride[]
  format: Json
} => {
  const { base, format, off, scoped } = plan(list, "eslint")
  const untyped = plan(
    Object.fromEntries(
      Object.entries(list).filter(
        ([, { eslint }]) => !("typescriptOnly" in eslint),
      ),
    ),
    "eslint",
  ).base
  const typedOnly = Object.keys(base).filter(
    (rule) => !isDeepStrictEqual(base[rule], untyped[rule]),
  )
  const overridesFor = (layer?: "next") =>
    off
      .filter((exemption) => exemption.layer === layer)
      .map(({ files, rules }) => ({ files, rules: rulesOff(rules) }))

  return {
    format: { ...format, overrides: [UNFORMATTED_LOCKFILES] },
    javascript: {
      ...rulesOff(typedOnly.filter((rule) => !(rule in untyped))),
      ...eslintRules(
        Object.fromEntries(
          typedOnly
            .filter((rule) => rule in untyped)
            .map((rule) => [rule, untyped[rule]]),
        ),
      ),
    },
    next: overridesFor("next"),
    overrides: [
      ...scoped.map(({ files, rules }) => ({
        files,
        rules: eslintRules(rules),
      })),
      ...overridesFor(),
    ],
    rules: eslintRules(base),
  }
}

/** The README's coverage table, footnotes included. */
export const coverageTable = (list: RuleList): string => {
  const notes: string[] = []
  const cell = (entry: Convention[Toolchain]): string => {
    if ("gap" in entry) {
      return `**Gap**: ${entry.gap}`
    }
    const numbers = (entry.notes ?? []).map((note) => {
      if (!notes.includes(note)) {
        notes.push(note)
      }
      return notes.indexOf(note) + 1
    })
    return numbers.length > 0 ? `✓ <sup>${numbers.join(", ")}</sup>` : "✓"
  }

  const rows = Object.values(list).map((convention) => [
    convention.title,
    ...TOOLCHAINS.map((toolchain) => cell(convention[toolchain])),
  ])
  const header = [
    "Convention",
    ...TOOLCHAINS.map((toolchain) => TOOLCHAIN_NAMES[toolchain]),
  ]
  const lines = [header, header.map(() => "---"), ...rows].map(
    (cells) => `| ${cells.join(" | ")} |`,
  )
  return [
    ...lines,
    "",
    ...notes.map((note, index) => `${index + 1}. ${note}`),
  ].join("\n")
}
