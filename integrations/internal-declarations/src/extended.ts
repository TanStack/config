// Relative specifiers that already carry an extension stay as written.
export { headMode } from './Head.dev.js'
export { joinPaths } from './nested/paths.js'

export type LazyPaths = typeof import('./nested/paths.js')
