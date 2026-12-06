import { createContext, useContext, type ReactNode } from 'react'

/** Power Panel search context: when the Owner types in "Search settings…", rows whose label/hint do not match hide themselves. */
export const SearchCtx = createContext('')
export const Row = ({ label, hint, children, testId }: { label: string; hint?: string; children: ReactNode; testId?: string }) => {
  const q = useContext(SearchCtx)
  if (q && !`${label} ${hint ?? ''}`.toLowerCase().includes(q)) return null
  return <div className="grid sm:grid-cols-[minmax(200px,38%)_1fr] gap-2 items-center py-2 border-b border-line/50" data-setting={label} data-testid={testId}><div><div className="text-sm">{label}</div>{hint && <div className="text-xs text-muted">{hint}</div>}</div><div className="flex items-center gap-2 flex-wrap min-w-0">{children}</div></div>
}
export type SP = { p: import('@/services/policies').Policies; S: (path: string, value: unknown) => void }
