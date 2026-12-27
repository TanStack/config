export { headMode } from './Head.dev.cjs';
export type { HmrStyle } from './hmr/index.cjs';
export type LazyHead = typeof import('./Head.dev.cjs');
export type LazyHmrStyle = import('./hmr/index.cjs').HmrStyle;
