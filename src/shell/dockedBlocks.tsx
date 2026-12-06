import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { PinOff } from 'lucide-react'
import { useWorkspaceOptional } from './WorkspaceContext'

/**
 * Block docking registry: a screen block registers its renderer by id; when the Owner chooses ⋮ → Dock, the block
 * is removed from the page flow and rendered in the right dock instead (A10). Persisted in layout.dock.docked.
 */
type Renderer = () => ReactNode
const registry = new Map<string, { title: string; render: Renderer }>()
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())
export function registerDockable(id: string, title: string, render: Renderer) { registry.set(id, { title, render }); notify(); return () => { registry.delete(id); notify() } }
const RegistryCtx = createContext(0)
export function useDockRegistryVersion() { const [v, setV] = useState(0); useEffect(() => { const l = () => setV((x) => x + 1); listeners.add(l); return () => { listeners.delete(l) } }, []); return v }

export function DockedBlocksHost() {
  useDockRegistryVersion()
  const ws = useWorkspaceOptional()
  const docked = ws?.layout.layout.dock.docked ?? []
  if (!docked.length) return <div className="p-4 text-xs text-muted text-center">Use ⋮ → Dock to side panel on any block</div>
  return (
    <RegistryCtx.Provider value={1}>
      <div className="flex flex-col gap-2 p-2" data-testid="docked-host">
        {docked.map((id) => { const r = registry.get(id); return (
          <div key={id} className="card overflow-hidden" data-testid={`docked-${id}`}>
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-line text-xs"><span className="font-semibold truncate flex-1">{r?.title ?? id}</span><button type="button" onClick={() => ws?.layout.dockBlock(id, false)} className="btn btn-ghost btn-sm" title="Undock"><PinOff size={12} /> Undock</button></div>
            <div className="p-2">{r ? r.render() : <div className="text-xs text-muted">Open the screen that owns this block to render it here.</div>}</div>
          </div>) })}
      </div>
    </RegistryCtx.Provider>
  )
}
export const useInsideDock = () => useContext(RegistryCtx) === 1
