// `@tanstack/integration-vanilla` is mapped to `./src/index.ts` through the
// tsconfig `paths` (without a `baseUrl`). The emitted declaration must keep
// the package specifier, because `src` is not published.
import type { optionalChaining } from '@tanstack/integration-vanilla'

export type OptionalChaining = typeof optionalChaining
