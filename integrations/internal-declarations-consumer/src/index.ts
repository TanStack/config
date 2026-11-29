import { Router } from '@tanstack/integration-internal-declarations'
import { extraInternal } from '@tanstack/integration-internal-declarations/extra'
import type { Match } from '@tanstack/integration-internal-declarations'

// Reads members that are tagged `@internal` in the library.
export function pendingCount(router: Router): number {
  return router._pending.size
}

export function strictParams(match: Match): Record<string, string> {
  return match._strictParams
}

export const extraName: string = extraInternal
