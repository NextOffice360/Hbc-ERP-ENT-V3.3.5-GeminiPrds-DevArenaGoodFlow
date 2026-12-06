// Build the single-file static demo (demo/index.html), add icons + README, and zip it for download.
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(new URL('..', import.meta.url).pathname)
const out = path.join(root, 'demo')
execSync('npx vite build --config vite.demo.config.ts', { cwd: root, stdio: 'inherit' })

fs.mkdirSync(path.join(out, 'icons'), { recursive: true })
for (const f of fs.readdirSync(path.join(root, 'public', 'icons'))) fs.copyFileSync(path.join(root, 'public', 'icons', f), path.join(out, 'icons', f))
for (const d of ['assets']) { const p = path.join(out, d); if (fs.existsSync(p) && fs.readdirSync(p).length === 0) fs.rmdirSync(p) }

fs.writeFileSync(path.join(out, 'README.txt'), `Haseeb Autos ERP v3.3.5 · static demo
=====================================
1. Unzip anywhere. 2. Double-click index.html (Chrome, Edge or Firefox). No server, no install, no internet needed.

Sign in: tap a staff card and enter PIN 1234 (Owner: Hassan). Open the shop from the Dashboard before selling.
Everything you enter stays in this browser (IndexedDB) — the demo works offline and keeps your data between sessions.
To start fresh: Power Panel → Data → Reset demo data, or clear site data for "file://" in the browser.

Not available from disk (needs the real deployment): installable PWA / service worker, camera scanning on some browsers,
printing to network printers, FBR / payment gateways, multi-device sync.
`)

const html = path.join(out, 'index.html')
const size = fs.statSync(html).size
const zip = path.join(root, '..', 'HaseebAutos-ERP-v3.3.5-static-demo.zip')
if (fs.existsSync(zip)) fs.unlinkSync(zip)
execSync(`zip -qr "${zip}" index.html icons README.txt`, { cwd: out })
console.log(`demo/index.html ${(size / 1048576).toFixed(1)} MB · zip ${(fs.statSync(zip).size / 1048576).toFixed(1)} MB → ${zip}`)
