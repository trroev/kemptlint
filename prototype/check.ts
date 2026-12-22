// PROTOTYPE - runs the real tools once each over every fixture, then compares with the list.
import { execFile } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { conventions } from './conventions.ts'
import type { Convention, Toolchain } from './shape.ts'

const cwd = new URL('consumer/', import.meta.url).pathname
const bin = (b: string) => new URL(`node_modules/.bin/${b}`, import.meta.url).pathname
const run = (b: string, ...args: string[]) => new Promise<string>((ok) =>
  execFile(bin(b), args, { cwd, maxBuffer: 1e8 }, (_e, out, err) => { if (!out && err) console.error(`${b}: ${err.slice(0, 1500)}`); ok(out) }))
const [biome, oxlint, oxfmt, eslint, prettier] = await Promise.all([
  run('biome', 'check', '--reporter=json', '--max-diagnostics=1000', 'src'),
  run('oxlint', '-f', 'json', 'src'), run('oxfmt', '--list-different', 'src'),
  run('eslint', '-f', 'json', 'src'), run('prettier', '--list-different', 'src'),
])
const found: Record<Toolchain, Map<string, Set<string>>> = { biome: new Map(), ox: new Map(), eslint: new Map() }
const add = (t: Toolchain, file: string, rule: string) => {
  const f = file.replace(/^.*?src\//, '')
  if (!found[t].has(f)) found[t].set(f, new Set())
  found[t].get(f)!.add(rule)
}
if (process.env.RAW) console.log(biome.slice(0, 3000), oxlint.slice(0, 1500))
for (const d of JSON.parse(biome).diagnostics) add('biome', typeof d.location.path === 'string' ? d.location.path : d.location.path.file, d.category.replace(/^lint\//, ''))
for (const d of JSON.parse(oxlint).diagnostics) add('ox', d.filename, d.code.replace(/^(.*)\((.*)\)$/, '$1/$2'))
for (const f of oxfmt.split('\n').filter(Boolean)) add('ox', f, 'format')
for (const f of JSON.parse(eslint)) for (const m of f.messages) add('eslint', f.filePath, m.ruleId ?? m.message)
for (const f of prettier.split('\n').filter(Boolean)) add('eslint', f, 'format')

let bad = 0
const report = (ok: boolean, what: string) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`) }
const files = readdirSync(new URL('consumer/src', import.meta.url), { recursive: true }) as string[]
const last = (r: string) => r.split('/').at(-1)!
// Baseline rules may also fire on a fixture; another convention's rule may not.
const owned = (t: Toolchain) => new Set(Object.values(conventions as Record<string, Convention>).flatMap((c) => 'lint' in c[t] ? Object.keys(c[t].lint).map(last) : ['format']))
for (const t of ['biome', 'ox', 'eslint'] as const) {
  for (const [id, c] of Object.entries(conventions) as [string, Convention][]) {
    const file = files.find((f) => f === `${id}.ts` || f === `${id}.tsx`)!
    const got = [...(found[t].get(file) ?? [])], e = c[t]
    if ('gap' in e) report(got.length === 0, `${t} ${id}: gap, reports nothing ${got}`)
    else {
      const want = 'format' in e ? ['format'] : Object.keys(e.lint).map(last)
      report(got.some((g) => want.includes(last(g))) && got.every((g) => want.includes(last(g)) || !owned(t).has(last(g))), `${t} ${id}: ${got.join(', ') || 'NOTHING'}`)
    }
  }
  for (const f of ['clean.ts', 'app/page.tsx', 'clean.config.ts']) report(!found[t].has(f), `${t} ${f} is clean ${[...(found[t].get(f) ?? [])]}`)
}
console.log(bad ? `\n${bad} failed` : '\nall as the list says')
process.exitCode = bad ? 1 : 0
