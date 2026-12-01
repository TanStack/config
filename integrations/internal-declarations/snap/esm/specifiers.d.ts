export { headMode } from './Head.dev.js';
export type { HmrStyle } from './hmr/index.js';
export type LazyHead = typeof import('./Head.dev.js');
export type LazyHmrStyle = import('./hmr/index.js').HmrStyle;
