// QA helper: simulate a NEW DEPLOY on top of the running preview without touching source code.
// Every hashed file in <out>/assets gets a fresh hash (file renamed + every reference rewritten in html/js/css/json),
// and sw.js / index.html get a new build id. Restore the real build afterwards with `npm run build`.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const out = process.argv[2] ?? 'dist'
const dir = path.join(out, 'assets')
const renames = new Map()
for (const f of fs.readdirSync(dir)) {
  const m = f.match(/^(.*)-([A-Za-z0-9_-]{8})(\.[a-z0-9.]+)$/)
  if (!m) continue
  let h = ''
  do h = crypto.randomBytes(9).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8); while ([...renames.values()].includes(`${m[1]}-${h}${m[3]}`))
  renames.set(f, `${m[1]}-${h}${m[3]}`)
}
const newId = new Date(Date.now() + 1000).toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
for (const file of walk(out)) {
  if (!/\.(html|js|css|json|webmanifest)$/.test(file)) continue
  let src = fs.readFileSync(file, 'utf8')
  const before = src
  for (const [a, b] of renames) src = src.split(a).join(b)
  src = src.replace(/hbc-v3\.3\.5-\d{14}/g, `hbc-v3.3.5-${newId}`).replace(/hbc-build" content="\d{14}"/, `hbc-build" content="${newId}"`)
  if (src !== before) fs.writeFileSync(file, src)
}
for (const [a, b] of renames) fs.renameSync(path.join(dir, a), path.join(dir, b))
console.log(JSON.stringify({ buildId: newId, renamed: renames.size }))
