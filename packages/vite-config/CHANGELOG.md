# @tanstack/vite-config

## 0.7.1

### Patch Changes

- [#440](https://github.com/TanStack/config/pull/440) [`15ece4d`](https://github.com/TanStack/config/commit/15ece4d3dbccf6a63d209af00e7dcd79b13e01d8) - Keep import specifiers as written in the declarations that `internalDeclarations` emits. They were still rewritten from tsconfig `paths` into relative paths, unlike the `dist/esm` and `dist/cjs` declarations.

## 0.7.0

### Minor Changes

- [#437](https://github.com/TanStack/config/pull/437) [`9a19d3e`](https://github.com/TanStack/config/commit/9a19d3e3c16de4cc57de8b55e3f64ed5a638524c) - Add the `internalDeclarations` option. It writes one more set of ESM declarations with `stripInternal: false` to `dist/internal` (or `dist/<dir>`), so packages in the same workspace can read members tagged `@internal` through a custom export condition while the published `dist/esm` and `dist/cjs` declarations stay trimmed.

### Patch Changes

- [#438](https://github.com/TanStack/config/pull/438) [`5cf0deb`](https://github.com/TanStack/config/commit/5cf0debaa7486597ccb64901187c18e3919ef54e) - Keep import specifiers in emitted declarations as written. Since 0.6.0, tsconfig `paths` were rewritten into relative paths even without a `baseUrl`, which pointed published declarations at source files that are not published.

## 0.6.0

### Minor Changes

- [#403](https://github.com/TanStack/config/pull/403) [`ebbe489`](https://github.com/TanStack/config/commit/ebbe48901af036cf8875445e376ecbf36a496f32) - Support vite-plugin-dts 5

  - Bump the bundled `vite-plugin-dts` to `5.0.3`, which adds TypeScript 7 / tsgo
    support and renames the `outDir` option to `outDirs`.
  - Emit `preserveModules` under both `build.rolldownOptions` and
    `build.rollupOptions`, so module preservation holds whether the consumer
    builds with Vite 7 (Rollup) or Vite 8 (Rolldown).

  This lets consumers on the new toolchain build declarations without patching
  `@tanstack/vite-config`.

## 0.5.2

### Patch Changes

- fix: esm module 99 and cjs module 100 ([#354](https://github.com/TanStack/config/pull/354))

## 0.5.1

### Patch Changes

- fix: declaration resolution where CJS output does not exist for import ([#352](https://github.com/TanStack/config/pull/352))

## 0.5.0

### Minor Changes

- Bump to Vite 8 with Rolldown. Drops Vite 6/7 support. Switches to `rolldownOptions` and native `resolve.tsconfigPaths`. ([#348](https://github.com/TanStack/config/pull/348))

### Patch Changes

- fix: remove rollup-plugin-preserve-directives ([#351](https://github.com/TanStack/config/pull/351))

## 0.4.3

### Patch Changes

- chore: use publishConfig exports ([#325](https://github.com/TanStack/config/pull/325))

## 0.4.2

### Patch Changes

- chore: build with tsdown ([#321](https://github.com/TanStack/config/pull/321))

## 0.4.1

### Patch Changes

- chore: update deps ([#315](https://github.com/TanStack/config/pull/315))

## 0.4.0

### Minor Changes

- feat: support for bundling dependencies ([#302](https://github.com/TanStack/config/pull/302))

## 0.3.0

### Minor Changes

- feat: update to vite v7 ([#292](https://github.com/TanStack/config/pull/292))

## 0.2.1

### Patch Changes

- chore: update dependencies ([#285](https://github.com/TanStack/config/pull/285))

## 0.2.0

### Minor Changes

- Add `beforeWriteDeclarationFile` callback ([#215](https://github.com/TanStack/config/pull/215))

## 0.1.0

### Minor Changes

- [#222](https://github.com/TanStack/config/pull/222) [`43aae6e`](https://github.com/TanStack/config/commit/43aae6efe2642634e1ce1867b80b15a8cc829ac6) Thanks [@lachlancollins](https://github.com/lachlancollins)! - Release @tanstack/vite-config
