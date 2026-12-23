---
'@tanstack/vite-config': minor
---

Check types and write declarations with TypeScript 7 instead of `vite-plugin-dts`. TypeScript 7.1 is now a dependency, so the `typescript` version of your project does not matter for the build.

You may have to change your project:

- The tsconfig has to work with TypeScript 7. Options it removed, such as `baseUrl` and `moduleResolution: node`, fail the build, and `@types/*` packages have to be listed in `types`.
- Packages with `.vue` files need `@vue/content-mapper` in the tsconfig's `contentMappers`. See the [Vue section of the docs](https://tanstack.com/config/latest/docs/vite#vue).
- TypeScript 7 reports some declaration errors that were ignored before, such as types from a package that is not a dependency (`TS2883`).
