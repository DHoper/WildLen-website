// Verifies i18n completeness:
//  1. both locale files have exactly the same keys
//  2. every static t('key') used in app/ exists in the locale files
// Dynamic keys (template literals) are checked by their static prefix only.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const flatten = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) => (v && typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`]))

const load = (f) => new Set(flatten(JSON.parse(readFileSync(f, 'utf8'))))
const zh = load('i18n/locales/zh-TW.json')
const en = load('i18n/locales/en.json')

let problems = 0
const report = (msg) => {
  problems++
  console.log(msg)
}

for (const k of zh) if (!en.has(k)) report(`en.json missing: ${k}`)
for (const k of en) if (!zh.has(k)) report(`zh-TW.json missing: ${k}`)

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : /\.(vue|ts)$/.test(name) ? [p] : []
  })

const allKeys = [...zh]
for (const file of walk('app')) {
  const src = readFileSync(file, 'utf8')
  for (const m of src.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) {
    if (!zh.has(m[1])) report(`${file}: unknown key '${m[1]}'`)
  }
  for (const m of src.matchAll(/\bt\(\s*`([a-zA-Z0-9_.]+)\$\{/g)) {
    if (!allKeys.some((k) => k.startsWith(m[1]))) report(`${file}: no keys with prefix '${m[1]}'`)
  }
}

console.log(problems ? `\n${problems} problem(s)` : `i18n OK — ${zh.size} keys in both locales`)
process.exit(problems ? 1 : 0)
