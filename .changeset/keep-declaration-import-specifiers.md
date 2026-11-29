---
'@tanstack/vite-config': patch
---

Keep import specifiers in emitted declarations as written. Since 0.6.0, tsconfig `paths` were rewritten into relative paths even without a `baseUrl`, which pointed published declarations at source files that are not published.
