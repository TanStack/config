// @ts-check

import { defineConfig } from 'vite'
import { externalizeDeps } from 'vite-plugin-externalize-deps'
import tsconfigPaths from 'vite-tsconfig-paths'
import { declarations } from './declarations.ts'
import type { UserConfig } from 'vite'
import type { Options } from './types.ts'

export type { Options }

export const tanstackViteConfig = (options: Options): UserConfig => {
  const outDir = options.outDir ?? 'dist'
  const cjs = options.cjs ?? true

  return defineConfig({
    resolve: {
      tsconfigPaths: !options.tsconfigPath,
    },
    plugins: [
      externalizeDeps({
        include: options.externalDeps ?? [],
        except: options.bundledDeps ?? [],
      }),
      // Use vite-tsconfig-paths plugin only when a custom tsconfigPath is specified,
      // otherwise Vite 8's native resolve.tsconfigPaths handles it
      options.tsconfigPath
        ? tsconfigPaths({
            projects: [options.tsconfigPath],
          })
        : undefined,
      declarations(options),
    ],
    build: {
      outDir,
      minify: false,
      sourcemap: true,
      lib: {
        entry: options.entry,
        formats: cjs ? ['es', 'cjs'] : ['es'],
        fileName: (format) => {
          if (format === 'cjs') return 'cjs/[name].cjs'
          return 'esm/[name].js'
        },
      },
      // Set both so module preservation holds whether the consumer builds
      // with Vite 7 (Rollup → `rollupOptions`) or Vite 8 (Rolldown →
      // `rolldownOptions`).
      rolldownOptions: {
        output: {
          preserveModules: true,
        },
      },
      rollupOptions: {
        output: {
          preserveModules: true,
        },
      },
    },
  })
}
