/** Generic multi-token search over a haystack builder; exact code hits always rank first. */
export interface SearchHit<T> { item: T; score: number }

function subseq(needle: string, hay: string): boolean { let i = 0; for (let j = 0; j < hay.length && i < needle.length; j++) if (hay[j] === needle[i]) i++; return i === needle.length }

export function rankSearch<T>(items: T[], query: string, opts: { haystack: (t: T) => string; codes?: (t: T) => string[]; name?: (t: T) => string; limit?: number; boost?: (t: T) => number }): SearchHit<T>[] {
  const q = query.trim().toLowerCase()
  const limit = opts.limit ?? 60
  if (!q) return items.slice(0, limit).map((item) => ({ item, score: 0 }))
  const tokens = q.split(/\s+/).filter(Boolean)
  const hits: SearchHit<T>[] = []
  for (const it of items) {
    const codes = (opts.codes?.(it) ?? []).map((c) => c.toLowerCase())
    if (codes.some((c) => c === q)) { hits.push({ item: it, score: 1000 }); continue }
    const hay = opts.haystack(it).toLowerCase()
    const name = (opts.name?.(it) ?? '').toLowerCase()
    let score = 0; let ok = true
    for (const t of tokens) {
      if (codes.some((c) => c.startsWith(t))) score += 60
      else if (name.startsWith(t)) score += 40
      else if (hay.includes(t)) score += 20
      else if (t.length >= 4 && subseq(t, name.replace(/[^a-z0-9]/g, ''))) score += 6
      else { ok = false; break }
    }
    if (ok) hits.push({ item: it, score: score + (opts.boost?.(it) ?? 0) })
  }
  hits.sort((a, b) => b.score - a.score)
  return hits.slice(0, limit)
}
