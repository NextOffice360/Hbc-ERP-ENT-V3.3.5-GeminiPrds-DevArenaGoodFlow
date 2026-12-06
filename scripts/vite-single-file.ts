import fs from 'node:fs'
import path from 'node:path'
import type { Plugin, ResolvedConfig } from 'vite'

/**
 * Inline the whole build into index.html so it opens from disk (file://) with no server: browsers refuse to fetch module
 * scripts, stylesheets-as-modules and JSON over file://, but inline <script type="module"> and <style> work everywhere.
 * Runs in `closeBundle` (after Vite's own post-processing such as `__VITE_PRELOAD__` replacement) and reads the written files,
 * so the inlined code is exactly what Vite emitted. Used only by vite.demo.config.ts with `inlineDynamicImports` (one chunk) and a
 * huge `assetsInlineLimit` (fonts/images become data URIs). No third-party plugin needed.
 */
export function singleFile(): Plugin {
  let config: ResolvedConfig
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return {
    name: 'hbc-single-file', apply: 'build',
    configResolved(c) { config = c },
    closeBundle() {
      const out = path.resolve(config.root, config.build.outDir)
      const htmlPath = path.join(out, 'index.html')
      if (!fs.existsSync(htmlPath)) return
      let html = fs.readFileSync(htmlPath, 'utf8')
      const inlined: string[] = []
      html = html.replace(/<script[^>]*\ssrc="(?:\.\/|\/)?([^"]+\.js)"[^>]*><\/script>/g, (tag, file: string) => {
        const p = path.join(out, file); if (!fs.existsSync(p)) return tag
        const code = fs.readFileSync(p, 'utf8').replace(/<\/script/gi, '<\\/script'); inlined.push(p)
        return `<script type="module">${code}</script>`
      })
      html = html.replace(/<link[^>]*\shref="(?:\.\/|\/)?([^"]+\.css)"[^>]*>/g, (tag, file: string) => {
        const p = path.join(out, file); if (!fs.existsSync(p)) return tag
        const css = fs.readFileSync(p, 'utf8').replace(/<\/style/gi, '<\\/style'); inlined.push(p)
        return `<style>${css}</style>`
      })
      html = html
        .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
        .replace(/\s*<link rel="manifest"[^>]*>/g, '') // no PWA install from disk
        .replace(/href="\/(icons\/)/g, 'href="./$1') // public icons live next to the html
      fs.writeFileSync(htmlPath, html)
      for (const p of inlined) fs.unlinkSync(p)
      const assets = path.join(out, 'assets')
      if (fs.existsSync(assets) && fs.readdirSync(assets).length === 0) fs.rmdirSync(assets)
      const left = html.match(/__VITE_PRELOAD__/g)?.length ?? 0
      config.logger.info(`single-file: inlined ${inlined.length} file(s) into index.html (${(fs.statSync(htmlPath).size / 1048576).toFixed(1)} MB)${left ? ` · WARNING ${left} unresolved preload markers` : ''}`)
    },
  }
}
