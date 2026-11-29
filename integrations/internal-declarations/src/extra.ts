import type { Match } from './index'

export type { MatchId } from './self'

export function matchId(match: Match): string {
  return match.id
}

/** @internal */
export const extraInternal = 'extra'
