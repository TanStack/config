// @ts-check

import { statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import { externalizeDeps } from 'vite-plugin-externalize-deps'
import tsconfigPaths from 'vite-tsconfig-paths'
import type { UserConfig } from 'vite'
import type { Options } from './types.js'

export type { Options }

// The source files that an extensionless relative specifier resolves to, in
// the order TypeScript tries them.
const sourceModuleSuffixes = ['.ts', '.tsx', '.d.ts', '.js', '.jsx']

const isFile = (path: string) =>
  statSync(path, { throwIfNoEntry: false })?.isFile() ?? false

/**
 * Looks up what a relative `specifier` points at in the source tree.
 *
 * Returns `'module'` for a module such as `<specifier>.ts`, `'directory'` for
 * a directory with an `index` module, and `undefined` when neither exists.
 */
function findSourceTarget(sourceDir: string, specifier: string) {
  const target = resolve(sourceDir, specifier)
  if (sourceModuleSuffixes.some((suffix) => isFile(`${target}${suffix}`))) {
    return 'module'
  }
  if (
    sourceModuleSuffixes.some((suffix) =>
      isFile(join(target, `index${suffix}`)),
    )
  ) {
    return 'directory'
  }
  return undefined
}

function ensureImportFileExtension({
  content,
  extension,
  sourceDir,
}: {
  content: string
  extension: string
  /** Source directory of the module that the declaration was emitted for */
  sourceDir: string | undefined
}) {
  const addExtension = (specifier: string) => {
    // Without a dot after the leading `./` and `../` segments
    const extensionless = /^(?:\.\.?\/)+[^.]+$/.test(specifier)
    // Already points at a script, e.g. `./foo.js`
    const scriptExtension = /\.[cm]?[jt]sx?$/.test(specifier)

    // In the CJS set, `./foo.js` for `foo.ts` becomes `./foo.cjs`, because
    // its declaration is `foo.d.cts`. Only TypeScript sources count: a `.js`
    // source, with `allowJs` or with a hand-written `.d.ts`, is kept as
    // written.
    if (extension === 'cjs' && sourceDir && specifier.endsWith('.js')) {
      const base = specifier.slice(0, -'.js'.length)
      const target = resolve(sourceDir, base)
      if (isFile(`${target}.ts`) || isFile(`${target}.tsx`)) {
        return `${base}.cjs`
      }
    }

    const target =
      sourceDir && !scriptExtension
        ? findSourceTarget(sourceDir, specifier)
        : undefined

    // e.g. `./hmr` for `hmr/index.ts`
    if (target === 'directory') {
      return `${specifier}/index.${extension}`
    }
    // e.g. `./foo` for `foo.ts`, or `./HeadContent.dev` for
    // `HeadContent.dev.tsx`. A specifier with a dot that names no source
    // module, such as `./data.json` or `./Comp.vue`, is kept as written.
    if (extensionless || target === 'module') {
      return `${specifier}.${extension}`
    }
    return specifier
  }

  // replace e.g. `import { foo } from './foo'` with `import { foo } from './foo.js'`
  content = content.replace(
    /((?:im|ex)port\s[\w{}/*\s,]+from\s['"])((?:\.\.?\/)+[^'"]+)(?=['"])/gm,
    (_, statement: string, specifier: string) =>
      statement + addExtension(specifier),
  )

  // replace e.g. `import('./foo')` with `import('./foo.js')`
  content = content.replace(
    /(import\(['"])((?:\.\.?\/)+[^'"]+)(?=['"])/gm,
    (_, statement: string, specifier: string) =>
      statement + addExtension(specifier),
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

  // Resolved Vite root, which `vite-plugin-dts` resolves `outDirs` and
  // `entryRoot` against.
  let root = process.cwd()

  /**
   * Maps a declaration file written to `declarationsDir` back to the source
   * directory of its module. Returns `undefined` when the file is outside
   * `declarationsDir`.
   */
  const getSourceDir = (declarationsDir: string, filePath: string) => {
    const relativeDir = relative(
      resolve(root, declarationsDir),
      dirname(filePath),
    )
    if (
      relativeDir === '..' ||
      relativeDir.startsWith(`..${sep}`) ||
      isAbsolute(relativeDir)
    ) {
      return undefined
    }
    return resolve(root, options.srcDir, relativeDir)
  }

  return defineConfig({
    resolve: {
      tsconfigPaths: !options.tsconfigPath,
    },
    plugins: [
      {
        name: 'tanstack-vite-config:root',
        configResolved(config) {
          root = config.root
        },
      },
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
            content: ensureImportFileExtension({
              content,
              extension: 'js',
              sourceDir: getSourceDir(`${outDir}/esm`, filePath),
            }),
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
                  sourceDir: getSourceDir(`${outDir}/cjs`, filePath),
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
                  sourceDir: getSourceDir(internalDeclarationsDir, filePath),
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
