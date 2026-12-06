import { createContext } from 'react'

/**
 * Lets a container (drawer, modal, page) collapse or expand every Section inside it at once.
 * Sections register on mount (so the container knows whether to show the toggle) and follow `open` whenever `version` changes.
 * Lives in primitives with no imports so both the drawer (primitives) and Section (shared) can use it without a cycle.
 */
export interface SectionsControl { register: () => () => void; version: number; open: boolean }
export const SectionsControlCtx = createContext<SectionsControl | null>(null)
