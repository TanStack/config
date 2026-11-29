import { Router } from '@tanstack/integration-internal-declarations'
import type { router as esmRouter } from './esm.mjs'

// Fails with "Types have separate declarations of a private property" if this
// file resolved a different declaration file for `Router` than `esm.mts`.
export const router: Router = {} as typeof esmRouter
export const pending: number = router._pending.size
