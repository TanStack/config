---
'@tanstack/vite-config': patch
---

Keep import specifiers as written in the declarations that `internalDeclarations` emits. They were still rewritten from tsconfig `paths` into relative paths, unlike the `dist/esm` and `dist/cjs` declarations.
