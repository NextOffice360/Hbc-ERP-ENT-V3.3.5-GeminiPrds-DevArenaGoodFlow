// Zero-downtime publish of a freshly built folder into the served folder (preview or production web root).
// Order matters: new hashed assets are COPIED IN first (old ones stay), then index.html / sw.js / static files are swapped with an
// atomic rename each, then assets that belong to neither the new nor the previous build are removed. The served folder is never
// missing, never half-written, and a tab opened on the previous build can still lazy-load its own chunks (one generation grace).
import fs from 'node:fs'
import path from 'node:path'

const [src = 'dist-next', dst = 'dist'] = process.argv.slice(2)
if (!fs.existsSync(src)) { console.error(`missing ${src}`); process.exit(1) }
if (!fs.existsSync(dst)) { fs.renameSync(src, dst); console.log(`published ${dst} (first deploy)`); process.exit(0) }

const listAssets = (swPath) => { try { const m = fs.readFileSync(swPath, 'utf8').match(/const ASSETS = (\[.*?\])\n/s); return m ? JSON.parse(m[1]).map((u) => u.replace(/^\/assets\//, '')) : [] } catch { return [] } }
const prev = new Set(listAssets(path.join(dst, 'sw.js')))
const next = new Set(listAssets(path.join(src, 'sw.js')))

const atomicCopy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); const tmp = `${to}.tmp-${process.pid}`; fs.copyFileSync(from, tmp); fs.renameSync(tmp, to) }
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))

// 1. hashed assets first (immutable, additive)
let added = 0
for (const f of fs.readdirSync(path.join(src, 'assets'))) { const to = path.join(dst, 'assets', f); if (!fs.existsSync(to)) { atomicCopy(path.join(src, 'assets', f), to); added++ } }
// 2. everything else (icons, samples, seed, manifest), then the two entry points last
const rest = walk(src).map((p) => path.relative(src, p)).filter((r) => !r.startsWith('assets' + path.sep) && r !== 'index.html' && r !== 'sw.js')
for (const r of rest) atomicCopy(path.join(src, r), path.join(dst, r))
atomicCopy(path.join(src, 'sw.js'), path.join(dst, 'sw.js'))
atomicCopy(path.join(src, 'index.html'), path.join(dst, 'index.html'))
// 3. prune assets older than one generation
let pruned = 0
for (const f of fs.readdirSync(path.join(dst, 'assets'))) if (!next.has(f) && !prev.has(f)) { fs.unlinkSync(path.join(dst, 'assets', f)); pruned++ }
fs.rmSync(src, { recursive: true, force: true })
console.log(`published ${dst}: +${added} assets, kept ${[...prev].filter((f) => !next.has(f)).length} from previous build, pruned ${pruned}`)
