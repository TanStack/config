// Relative specifiers without an extension: a module whose base name
// contains a dot, and a directory with an index module.
export { headMode } from './Head.dev'
export type { HmrStyle } from './hmr'

export type LazyHead = typeof import('./Head.dev')
export type LazyHmrStyle = import('./hmr').HmrStyle
