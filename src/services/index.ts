import type { ErpAdapter } from './adapter'
import { createPreviewAdapter } from './adapters/previewAdapter'
import { createHttpAdapter } from './adapters/httpAdapter'

/** Adapter factory · VITE_ERP_ADAPTER=preview|http. Capacitor/Tauri builds use http with their configured base URL. */
export function createAdapterFromEnv(): ErpAdapter {
  const kind = (import.meta.env.VITE_ERP_ADAPTER as string | undefined) ?? 'preview'
  if (kind === 'http') {
    return createHttpAdapter({
      baseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1',
      getToken: () => localStorage.getItem('hbc.token'),
      getHeaders: () => ({ 'X-Device-Id': localStorage.getItem('hbc.deviceId') ?? '', 'Accept-Language': document.documentElement.dataset.lang === 'ur' ? 'ur' : 'en' }),
      onUnauthorized: () => { localStorage.removeItem('hbc.token') },
    })
  }
  return createPreviewAdapter()
}

export * from './adapter'
export * from './schemas'
export * from './ErpContext'
export * from './drafts'
export * from './live'
export * from './policiesContext'
export * from './policies'
export * from './permissions'
export * from './events'
export { createCommands, AGENTS, nextStage, stageIndex, DomainError, GateClosedError, PermissionError } from './commands'
export type { Commands, OpCtx } from './commands'
export { db } from './db'
