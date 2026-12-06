import type { z } from 'zod'

/**
 * Typed HTTP client for the Laravel 13 / OpenAPI 3.1 backend.
 * Conventions: Bearer token · Accept: application/json · Laravel paginator (`data`, `meta`) · 422 `{ message, errors }`.
 * Every response can be validated against a Zod schema so UI code never sees an unexpected shape.
 */
export interface ApiClientConfig {
  baseUrl: string
  getToken?: () => string | null | Promise<string | null>
  getHeaders?: () => Record<string, string>
  onUnauthorized?: () => void
  timeoutMs?: number
  fetchImpl?: typeof fetch
}
export class ApiError extends Error {
  constructor(public status: number, message: string, public code: string = 'http_error', public details?: unknown) { super(message); this.name = 'ApiError' }
  get isValidation() { return this.status === 422 }
  get isNetwork() { return this.status === 0 }
}
export type QueryParams = Record<string, string | number | boolean | string[] | undefined | null>

export interface RequestOptions<T> { query?: QueryParams; body?: unknown; schema?: z.ZodType<T>; signal?: AbortSignal; headers?: Record<string, string>; idempotencyKey?: string }

export function buildQuery(params?: QueryParams): string {
  if (!params) return ''
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    if (Array.isArray(v)) v.forEach((x) => sp.append(`${k}[]`, String(x)))
    else sp.set(k, String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

export function createApiClient(cfg: ApiClientConfig) {
  const base = cfg.baseUrl.replace(/\/+$/, '')
  const f = cfg.fetchImpl ?? fetch
  async function request<T>(method: string, path: string, opts: RequestOptions<T> = {}): Promise<T> {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), cfg.timeoutMs ?? 20000)
    opts.signal?.addEventListener('abort', () => ctrl.abort())
    const token = await cfg.getToken?.()
    const headers: Record<string, string> = { Accept: 'application/json', ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : {}), ...(cfg.getHeaders?.() ?? {}), ...(opts.headers ?? {}) }
    let res: Response
    try {
      res = await f(`${base}${path.startsWith('/') ? '' : '/'}${path}${buildQuery(opts.query)}`, { method, headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined, signal: ctrl.signal, credentials: 'include' })
    } catch (e) {
      clearTimeout(timer)
      throw new ApiError(0, e instanceof Error && e.name === 'AbortError' ? 'Request timed out' : 'Network unreachable', 'network', e)
    }
    clearTimeout(timer)
    if (res.status === 401) cfg.onUnauthorized?.()
    const text = await res.text()
    const json = text ? (JSON.parse(text) as unknown) : null
    if (!res.ok) {
      const j = (json ?? {}) as { message?: string; errors?: unknown; code?: string }
      throw new ApiError(res.status, j.message ?? `${res.status} ${res.statusText}`, j.code ?? (res.status === 422 ? 'validation' : 'http_error'), j.errors)
    }
    if (opts.schema) {
      const parsed = opts.schema.safeParse(json)
      if (!parsed.success) throw new ApiError(500, 'Response did not match the expected schema', 'schema', parsed.error.issues)
      return parsed.data
    }
    return json as T
  }
  return {
    get: <T,>(path: string, opts?: RequestOptions<T>) => request<T>('GET', path, opts),
    post: <T,>(path: string, body?: unknown, opts?: RequestOptions<T>) => request<T>('POST', path, { ...opts, body }),
    put: <T,>(path: string, body?: unknown, opts?: RequestOptions<T>) => request<T>('PUT', path, { ...opts, body }),
    patch: <T,>(path: string, body?: unknown, opts?: RequestOptions<T>) => request<T>('PATCH', path, { ...opts, body }),
    delete: <T,>(path: string, opts?: RequestOptions<T>) => request<T>('DELETE', path, opts),
    baseUrl: base,
  }
}
export type ApiClient = ReturnType<typeof createApiClient>
