let counter = 0
export function uid(prefix = 'id'): string { counter = (counter + 1) % 1296; return `${prefix}-${Date.now().toString(36)}${counter.toString(36).padStart(2, '0')}` }

/** Provisional offline number: TMP-<BRANCH>-<base36 time>. The server (or local sequence when online) assigns the final number. */
export const tmpNo = (prefix: string, branchShort: string) => `TMP-${prefix}-${branchShort}-${Date.now().toString(36).toUpperCase().slice(-6)}`
export const docNo = (prefix: string, seq: number, width = 5) => `${prefix}-${String(seq).padStart(width, '0')}`
export function nextSeq(existing: string[], prefix: string): number {
  let max = 0
  const re = new RegExp(`^${prefix.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}-(\\d+)$`)
  for (const id of existing) { const m = id.match(re); if (m) max = Math.max(max, Number(m[1])) }
  return max + 1
}
/** Simple FNV-1a hash for the audit chain (not cryptographic; the server re-hashes with SHA-256). */
export function fnv1a(input: string): string { let h = 0x811c9dc5; for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 0x01000193) } return (h >>> 0).toString(16).padStart(8, '0') }
export const idempotencyKey = (kind: string, recordId: string) => `${kind}:${recordId}`
