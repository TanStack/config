---
'@tanstack/vite-config': minor
---

Add the `internalDeclarations` option. It writes one more set of ESM declarations with `stripInternal: false` to `dist/internal` (or `dist/<dir>`), so packages in the same workspace can read members tagged `@internal` through a custom export condition while the published `dist/esm` and `dist/cjs` declarations stay trimmed.
