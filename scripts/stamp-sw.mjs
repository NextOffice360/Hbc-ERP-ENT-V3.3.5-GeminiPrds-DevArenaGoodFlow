// Stamp the built service worker with a per-build id and the list of hashed assets to precache.
// Why: a constant cache name across deploys left old chunks cached forever, and an un-precached shell could reference chunks that no
// longer exist after a deploy (blank page / flashing). Run after `vite build` on the output folder (see package.json "build").
import fs from 'node:fs'
import path from 'node:path'

const out = process.argv[2] ?? 'dist'
const id = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14)
const assetsDir = path.join(out, 'assets')
const assets = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir).filter((f) => !f.endsWith('.map')).map((f) => '/assets/' + f) : []

const sw = path.join(out, 'sw.js')
if (fs.existsSync(sw)) {
  const src = fs.readFileSync(sw, 'utf8').replace(/__BUILD_ID__/g, id).replace('/*__ASSETS__*/[]', JSON.stringify(assets))
  fs.writeFileSync(sw, src)
  console.log(`sw.js stamped ${id} (${assets.length} assets precached)`)
}
const idx = path.join(out, 'index.html')
if (fs.existsSync(idx)) fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace('</head>', `<meta name="hbc-build" content="${id}"></head>`))
