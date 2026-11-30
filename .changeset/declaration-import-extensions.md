---
'@tanstack/vite-config': patch
---

Add file extensions to two kinds of relative specifiers in emitted declarations that were left unresolvable. A module whose name contains a dot, such as `./HeadContent.dev` for `HeadContent.dev.tsx`, now gets `.js` (or `.cjs`). A directory import, such as `../hmr` for `hmr/index.ts`, now becomes `../hmr/index.js` instead of `../hmr.js`. Both are decided from the source files next to the importing module; anything not found there is handled as before.
