// The package's own name is mapped to `./src/index.ts` through the tsconfig
// `paths` (without a `baseUrl`). Every declaration set must keep the package
// specifier, because `src` is not published.
import type { Match } from '@tanstack/integration-internal-declarations'

export type MatchId = Match['id']
