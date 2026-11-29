// @ts-check

import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import { externalizeDeps } from 'vite-plugin-externalize-deps'
import tsconfigPaths from 'vite-tsconfig-paths'
import type { UserConfig } from 'vite'
import type { Options } from './types.js'

export type { Options }

function ensureImportFileExtension({
  content,
  extension,
}: {
  content: string
  extension: string
}) {
  // replace e.g. `import { foo } from './foo'` with `import { foo } from './foo.js'`
  content = content.replace(
    /(im|ex)port\s[\w{}/*\s,]+from\s['"](?:\.\.?\/)+?[^.'"]+(?=['"];?)/gm,
    `$&.${extension}`,
  )

  // replace e.g. `import('./foo')` with `import('./foo.js')`
  content = content.replace(
    /import\(['"](?:\.\.?\/)+?[^.'"]+(?=['"];?)/gm,
    `$&.${extension}`,
  )
  return content
}

function getInternalDeclarationsDir(options: Options, outDir: string) {
  const internal = options.internalDeclarations
  if (!internal) {
    return undefined
  }
  const dir = (internal === true ? undefined : internal.dir) ?? 'internal'
  return `${outDir}/${dir}`
}

export const tanstackViteConfig = (options: Options): UserConfig => {
  const outDir = options.outDir ?? 'dist'
  const cjs = options.cjs ?? true
  const internalDeclarationsDir = getInternalDeclarationsDir(options, outDir)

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
      dts({
        outDirs: `${outDir}/esm`,
        entryRoot: options.srcDir,
        include: options.srcDir,
        exclude: options.exclude,
        tsconfigPath: options.tsconfigPath,
        // Keep the import specifiers as written. Rewriting tsconfig `paths`
        // into relative paths points published declarations at unpublished
        // source files.
        pathsToAliases: false,
        compilerOptions: {
          module: 99, // ESNext
          declarationMap: false,
        },
        beforeWriteFile: (filePath, content) => {
          content =
            options.beforeWriteDeclarationFile?.(filePath, content) || content
          return {
            filePath,
            content: ensureImportFileExtension({ content, extension: 'js' }),
          }
        },
        afterDiagnostic: (diagnostics) => {
          if (diagnostics.length > 0) {
            console.error('Please fix the above type errors')
            process.exit(1)
          }
        },
      }),
      cjs
        ? dts({
            outDirs: `${outDir}/cjs`,
            entryRoot: options.srcDir,
            include: options.srcDir,
            exclude: options.exclude,
            tsconfigPath: options.tsconfigPath,
            pathsToAliases: false,
            compilerOptions: {
              module: 100, // CommonJS - Node16
              declarationMap: false,
            },
            beforeWriteFile: (filePath, content) => {
              content =
                options.beforeWriteDeclarationFile?.(filePath, content) ||
                content
              return {
                filePath: filePath.replace('.d.ts', '.d.cts'),
                content: ensureImportFileExtension({
                  content,
                  extension: 'cjs',
                }),
              }
            },
            afterDiagnostic: (diagnostics) => {
              if (diagnostics.length > 0) {
                console.error('Please fix the above type errors')
                process.exit(1)
              }
            },
          })
        : undefined,
      // Same as the ESM declarations, but without `stripInternal`, so that
      // members tagged `@internal` stay in. Meant for workspace siblings that
      // resolve it through a custom export condition.
      internalDeclarationsDir
        ? dts({
            outDirs: internalDeclarationsDir,
            entryRoot: options.srcDir,
            include: options.srcDir,
            exclude: options.exclude,
            tsconfigPath: options.tsconfigPath,
            pathsToAliases: false,
            compilerOptions: {
              module: 99, // ESNext
              declarationMap: false,
              stripInternal: false,
            },
            beforeWriteFile: (filePath, content) => {
              content =
                options.beforeWriteDeclarationFile?.(filePath, content) ||
                content
              return {
                filePath,
                content: ensureImportFileExtension({
                  content,
                  extension: 'js',
                }),
              }
            },
          })
        : undefined,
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
