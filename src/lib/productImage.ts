/** Product imagery helpers · deterministic SVG placeholder (brand initials + category hue) and client-side resize for uploads. */
const hue = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h }
export function placeholderImage(p: { name: string; brand?: string; category?: string; sku: string }, size = 160): string {
  const initials = (p.brand || p.name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || 'P'
  const h = hue(p.category || p.brand || p.sku)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h} 55% 42%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360} 55% 30%)"/></linearGradient></defs><rect width="160" height="160" rx="18" fill="url(#g)"/><text x="80" y="92" font-family="Inter, system-ui, sans-serif" font-size="56" font-weight="700" text-anchor="middle" fill="rgba(255,255,255,.92)">${initials.replace(/[<>&]/g, '')}</text><text x="80" y="134" font-family="Inter, system-ui, sans-serif" font-size="14" text-anchor="middle" fill="rgba(255,255,255,.7)">${p.sku.slice(0, 12).replace(/[<>&]/g, '')}</text></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}
export const primaryImage = (p: { images?: string[]; name: string; brand?: string; category?: string; sku: string }) => p.images?.[0] ?? placeholderImage(p)

/** Resize an uploaded image to ≤ `max` px on the longest side and return a JPEG data URL (≈ 40–120 KB). */
export function resizeImageFile(file: File, max = 800, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
      const ctx = c.getContext('2d'); if (!ctx) { reject(new Error('Canvas unavailable')); return }
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Not an image')) }
    img.src = url
  })
}
