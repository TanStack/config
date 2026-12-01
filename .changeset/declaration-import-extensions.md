---
'@tanstack/vite-config': patch
---

Fix relative specifiers in emitted declarations that did not resolve. A module whose name contains a dot, such as `./HeadContent.dev` for `HeadContent.dev.tsx`, now gets `.js` (or `.cjs`). A directory import, such as `../hmr` for `hmr/index.ts`, now becomes `../hmr/index.js` instead of `../hmr.js`. In the CJS declarations, a specifier written as `./foo.js` for a TypeScript source `foo.ts` now becomes `./foo.cjs`, matching `foo.d.cts`. Each case is decided from the source files next to the importing module; anything not found there is handled as before.
