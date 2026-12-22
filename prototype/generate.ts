// PROTOTYPE - conventions.ts in, published config files and the coverage table out.
import { writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { conventions } from './conventions.ts'
import type { Convention, Toolchain } from './shape.ts'

const list = Object.entries(conventions) as [string, Convention][]
type Json = Record<string, any>

const merge = (a: Json, b: Json): Json => {
  const out = { ...a }
  for (const [k, v] of Object.entries(b)) {
    if (out[k] === undefined || isDeepStrictEqual(out[k], v)) out[k] = v
    else if (Array.isArray(out[k]) && Array.isArray(v)) out[k] = [...out[k], ...v] // e.g. two naming-convention selectors
    else if (typeof out[k] === 'object' && typeof v === 'object') out[k] = merge(out[k], v)
    else throw new Error(`two conventions disagree on ${k}`)
  }
  return out
}

/** Neutral plan: base rules, scoped rules, and exemptions per layer. */
const plan = (tool: Toolchain) => {
  let base: Json = {}, format: Json = {}
  const scoped: { files: string[]; rules: Json }[] = []
  const off: { files: string[]; rules: string[]; layer?: 'next' }[] = []
  const owner = new Map<string, string>()
  for (const [id, c] of list) {
    const e = c[tool]
    if ('gap' in e) continue
    if ('format' in e) { format = merge(format, e.format); continue }
    const scope = JSON.stringify([c.files, c.exempt])
    for (const rule of Object.keys(e.lint)) {
      if (owner.has(rule) && owner.get(rule) !== scope) throw new Error(`${id}: ${rule} is shared by conventions with different scopes`)
      owner.set(rule, scope)
    }
    if (c.files) scoped.push({ files: c.files, rules: e.lint })
    else base = merge(base, e.lint)
    for (const x of c.exempt ?? []) off.push({ ...x, rules: Object.keys(e.lint) })
  }
  return { base, format, scoped, off }
}

const write = (f: string, body: string) => writeFileSync(new URL(`kemptlint/${f}`, import.meta.url), body)
const json = (v: unknown) => JSON.stringify(v, null, 2) + '\n'
const js = (v: unknown) => `// Generated from conventions.ts\nexport default ${json(v)}`

// Biome: group/rule paths nested, options beside a level
{
  const p = plan('biome')
  const nest = (rules: Json, off = false) => {
    const linter: Json = {}, assist: Json = {}
    for (const [path, o] of Object.entries(rules)) {
      const parts = path.split('/')
      const isAssist = parts[0] === 'assist'
      const [group, name] = isAssist ? parts.slice(1) : parts
      const value = off ? 'off' : o === true ? (isAssist ? 'on' : 'error') : { level: isAssist ? 'on' : 'error', options: o }
      ;((isAssist ? assist : linter)[group] ??= {})[name] = value
    }
    return { ...(Object.keys(linter).length && { linter: { rules: linter } }), ...(Object.keys(assist).length && { assist: { actions: assist } }) }
  }
  const offs = (layer?: 'next') => p.off.filter((o) => o.layer === layer)
    .map((o) => ({ includes: o.files, ...nest(Object.fromEntries(o.rules.map((r) => [r, true])), true) }))
  const base: Json = nest(p.base)
  base.linter.rules = { recommended: true, ...base.linter.rules }
  write('biome.json', json({ formatter: { indentStyle: 'space' }, ...p.format, ...base,
    overrides: [...p.scoped.map((s) => ({ includes: s.files, ...nest(s.rules) })), ...offs()] }))
  write('biome-next.json', json({ overrides: offs('next') }))
}

const toRules = (rules: Json) => Object.fromEntries(Object.entries(rules).map(([r, o]) => [r, o === true ? 'error' : ['error', ...o]]))
const offRules = (rules: string[]) => Object.fromEntries(rules.map((r) => [r, 'off']))

// oxlint + oxfmt
{
  const p = plan('ox')
  const offs = (layer?: 'next') => p.off.filter((o) => o.layer === layer).map((o) => ({ files: o.files, rules: offRules(o.rules) }))
  write('oxlint.js', js({ plugins: ['typescript', 'unicorn', 'oxc', 'import', 'react'], categories: { correctness: 'error' }, rules: toRules(p.base),
    overrides: [...p.scoped.map((s) => ({ files: s.files, rules: toRules(s.rules) })), ...offs()] }))
  write('oxlint-next.js', js({ plugins: [], overrides: offs('next') }))
  write('oxfmt.js', js({ printWidth: 80, ...p.format }))
}

// ESLint + Prettier
{
  const p = plan('eslint')
  const offs = (layer?: 'next') => p.off.filter((o) => o.layer === layer).map((o) => ({ files: o.files, rules: offRules(o.rules) }))
  write('eslint.js', `// Generated from conventions.ts
import js from '@eslint/js'
import react from '@eslint-react/eslint-plugin'
import perfectionist from 'eslint-plugin-perfectionist'
import tseslint from 'typescript-eslint'

export default [
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  { languageOptions: { parserOptions: { projectService: true } }, plugins: { perfectionist, '@eslint-react': react } },
  ...${json([{ rules: toRules(p.base) }, ...p.scoped.map((s) => ({ files: s.files, rules: toRules(s.rules) })), ...offs()]).trim()},
]
`)
  write('eslint-next.js', js(offs('next')))
  write('prettier.js', js(p.format))
}

// Coverage table
{
  const notes: string[] = []
  const cell = (e: Convention[Toolchain]) => {
    if ('gap' in e) return `Gap: ${e.gap}`
    const refs = (e.notes ?? []).map((n) => { if (!notes.includes(n)) notes.push(n); return `[${notes.indexOf(n) + 1}]` })
    return ['✓', ...refs].join(' ')
  }
  const rows = list.map(([, c]) => `| ${c.title} | ${cell(c.biome)} | ${cell(c.ox)} | ${cell(c.eslint)} |`)
  writeFileSync(new URL('COVERAGE.md', import.meta.url), ['| Convention | Biome | oxlint + oxfmt | ESLint + Prettier |', '| --- | --- | --- | --- |', ...rows, '',
    ...notes.map((n, i) => `${i + 1}. ${n}`), ''].join('\n'))
}
