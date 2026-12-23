import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import {
  basename,
  dirname,
  isAbsolute,
  join,
  parse,
  relative,
  resolve,
} from 'node:path'
import { createFileSystemLayer } from '@typescript/native/fs'
import {
  API,
  formatDiagnosticsWithColorAndContext,
} from '@typescript/native/sync'
import { createFilter, normalizePath } from 'vite'
import { ensureImportFileExtension } from './import-extensions.ts'
import type { Diagnostic, Program } from '@typescript/native/sync'
import type { Plugin } from 'vite'
import type { Options } from './types.ts'

const declarationFile = /\.d\.[cm]?ts$/

// What `.svelte` files get, as TypeScript cannot read them
const svelteDeclaration =
  "export { SvelteComponent as default } from 'svelte';\n"

/** Declaration text by the path of the source file it was emitted for. */
type Declarations = Map<string, string>

type EmittedDeclarations = {
  published: Declarations
  internal: Declarations | undefined
}

function getInternalDeclarationsDir(options: Options): string | undefined {
  const internal = options.internalDeclarations
  if (!internal) {
    return undefined
  }
  return (internal === true ? undefined : internal.dir) ?? 'internal'
}

/** e.g. `foo.d.ts` for `foo.tsx`, and `App.vue.d.ts` for `App.vue` */
function getDeclarationName(sourceFile: string): string {
  const name = sourceFile.replace(/\.([cm]?)[jt]sx?$/, '.d.$1ts')
  return name === sourceFile ? `${sourceFile}.d.ts` : name
}

function assertNoErrors(
  diagnostics: ReadonlyArray<Diagnostic>,
  program: Program,
): void {
  if (diagnostics.length > 0) {
    throw new Error(
      `Please fix these type errors:\n\n${formatDiagnosticsWithColorAndContext(diagnostics, program)}`,
    )
  }
}

/**
 * Type-checks the files in `srcDir` and emits their declarations in memory.
 *
 * `bundledModules` are the modules of the Vite build. They show which
 * components TypeScript did not see.
 */
function emitDeclarations(
  options: Options,
  root: string,
  bundledModules: Array<string>,
): EmittedDeclarations {
  const srcDir = resolve(root, options.srcDir)
  const tsconfig = resolve(root, options.tsconfigPath ?? 'tsconfig.json')

  const isIncluded = createFilter(
    undefined,
    options.exclude?.flatMap((pattern) => [pattern, `${pattern}/**`]),
    { resolve: root },
  )
  const isSource = (file: string) => {
    const path = relative(srcDir, file)
    return !path.startsWith('..') && !isAbsolute(path) && isIncluded(file)
  }

  const api = new API({
    cwd: root,
    // Lets the tsconfig use `contentMappers`, e.g. for `.vue` files
    runExternalCode: true,
  })

  try {
    const parsed = api.parseConfigFile(tsconfig)
    const files = parsed.fileNames.filter(isSource)

    // Loads `files` with a tsconfig that exists in memory only. It extends the
    // project's own, because `contentMappers` can only be set in a tsconfig.
    const createProgram = (compilerOptions: { stripInternal?: boolean }) => {
      const config = join(
        dirname(tsconfig),
        `${basename(tsconfig, '.json')}.tanstack-declarations.json`,
      )
      const content = {
        extends: `./${basename(tsconfig)}`,
        compilerOptions: {
          declaration: true,
          declarationMap: false,
          checkJs: false,
          skipLibCheck: true,
          // The declarations are read from memory, so no path can conflict
          noEmit: true,
          // `files` can leave out files that the others import
          composite: false,
          tsBuildInfoFile: null,
          // Output paths are based on `srcDir`. The package's own `imports`
          // can lead to files in `outDir`, which a narrower root rejects.
          rootDir: parse(root).root,
          ...compilerOptions,
        },
        files,
        include: [],
        // Not inherited through `extends`
        references: (parsed.raw as { references?: unknown } | undefined)
          ?.references,
      }
      const snapshot = api.createSnapshot({
        openProjects: [config],
        fileSystem: createFileSystemLayer([[config, JSON.stringify(content)]]),
      })
      return snapshot.getProjects()[0]!.program
    }

    const program = createProgram({})
    const programFiles = new Set<string>(program.getSourceFileNames())

    // Without a content mapper TypeScript skips components, and a `*.vue` shim
    // hides that they are missing.
    const unmapped = bundledModules.filter(
      (id) =>
        /\.(?:vue|svelte)$/.test(id) && isSource(id) && !programFiles.has(id),
    )
    const unmappedVue = unmapped.filter((id) => id.endsWith('.vue'))
    if (unmappedVue.length > 0) {
      throw new Error(
        `No declarations for ${unmappedVue.map((id) => relative(root, id)).join(', ')}. Install \`@vue/content-mapper\` and add it to \`contentMappers\` in ${relative(root, tsconfig)}. See https://tanstack.com/config/latest/docs/vite#vue`,
      )
    }

    assertNoErrors(
      [
        ...program.getConfigFileParsingDiagnostics(),
        ...program.getProgramDiagnostics(),
        ...program.getGlobalDiagnostics(),
        ...program.getSyntacticDiagnostics(),
        ...program.getSemanticDiagnostics(),
        ...program.getDeclarationDiagnostics(),
      ],
      program,
    )

    const emit = (from: Program): Declarations => {
      const sources = from.getSourceFileNames().filter(isSource)
      const { diagnostics, outputFiles } = from.getDeclarationEmit(
        sources.filter(
          (file) => !declarationFile.test(file) && !file.endsWith('.json'),
        ),
      )
      assertNoErrors(diagnostics, from)

      const emitted: Declarations = new Map(
        unmapped.map((file) => [file, svelteDeclaration]),
      )
      for (const { sourceFileName, text } of outputFiles.values()) {
        if (sourceFileName) {
          emitted.set(sourceFileName, text)
        }
      }
      for (const file of sources) {
        // TypeScript emits nothing for JSON, and its text is a valid type
        if (file.endsWith('.json')) {
          const json = readFileSync(file, 'utf8').trim()
          emitted.set(
            file,
            `declare const _default: ${json};\nexport default _default;\n`,
          )
        }
        // A hand-written `foo.d.ts` describes the `foo.js` next to it
        const script = file.replace(/\.d\.([cm]?)ts$/, '.$1js')
        if (script !== file && emitted.has(script)) {
          emitted.set(script, readFileSync(file, 'utf8'))
        }
      }
      return emitted
    }

    const published = emit(program)
    if (!options.internalDeclarations) {
      return { published, internal: undefined }
    }
    return {
      published,
      internal: parsed.options.stripInternal
        ? emit(createProgram({ stripInternal: false }))
        : published,
    }
  } finally {
    api.close()
  }
}

function writeDeclarations(
  options: Options,
  root: string,
  emitted: Declarations,
  dir: string,
  extension: 'js' | 'cjs',
): void {
  const srcDir = resolve(root, options.srcDir)
  const outDir = resolve(root, options.outDir ?? 'dist', dir)

  for (const [sourceFile, text] of emitted) {
    const filePath = join(
      outDir,
      relative(srcDir, getDeclarationName(sourceFile)),
    )
    const content = ensureImportFileExtension({
      content: options.beforeWriteDeclarationFile?.(filePath, text) || text,
      extension,
      sourceDir: dirname(sourceFile),
    })
    mkdirSync(dirname(filePath), { recursive: true })
    writeFileSync(
      extension === 'cjs' ? filePath.replace(/\.d\.ts$/, '.d.cts') : filePath,
      content,
    )
  }
}

/**
 * Type-checks the package with TypeScript 7 and writes its declarations:
 * `esm`, `cjs` unless it is turned off, and the `internalDeclarations` set
 * when it is turned on.
 */
export function declarations(options: Options): Plugin {
  const internalDir = getInternalDeclarationsDir(options)

  let root = process.cwd()
  let emitted: EmittedDeclarations | undefined
  let written = false

  // Vite runs all hooks but `closeBundle` once per output format. The first
  // format checks the types before anything is written, and writes the
  // declarations of every set once Vite has emptied `outDir`.
  return {
    name: 'tanstack-vite-config:declarations',
    apply: 'build',
    configResolved(config) {
      root = config.root
    },
    buildEnd(error) {
      if (error || emitted) {
        return
      }
      emitted = emitDeclarations(
        options,
        root,
        [...this.getModuleIds()].map(normalizePath),
      )
    },
    writeBundle() {
      if (!emitted || written) {
        return
      }
      written = true
      writeDeclarations(options, root, emitted.published, 'esm', 'js')
      if (options.cjs ?? true) {
        writeDeclarations(options, root, emitted.published, 'cjs', 'cjs')
      }
      if (internalDir && emitted.internal) {
        writeDeclarations(options, root, emitted.internal, internalDir, 'js')
      }
    },
    closeBundle() {
      emitted = undefined
      written = false
    },
  }
}
