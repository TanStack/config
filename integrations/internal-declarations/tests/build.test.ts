import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tanstackViteConfig } from '@tanstack/vite-config'
import ts from 'typescript'
import { build, mergeConfig } from 'vite'
import { afterAll, describe, expect, it } from 'vitest'
import type { Options } from '@tanstack/vite-config'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')
const distDir = `${rootDir}/dist`

const listFiles = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1))
    .sort()

const readDeclarations = (dir: string) =>
  Object.fromEntries(
    listFiles(dir)
      .filter((file) => /\.d\.c?ts$/.test(file))
      .map((file) => [file, readFileSync(join(dir, file), 'utf8')]),
  )

const tempDirs: Array<string> = []

afterAll(() => {
  tempDirs.forEach((dir) => rmSync(dir, { recursive: true, force: true }))
})

/** Builds the fixture with `options` into a temporary directory. */
async function buildVariant(options: Partial<Options>) {
  const outDir = mkdtempSync(join(tmpdir(), 'tanstack-internal-declarations-'))
  tempDirs.push(outDir)
  await build(
    mergeConfig(
      { root: rootDir, configFile: false, logLevel: 'silent' },
      tanstackViteConfig({
        entry: ['./src/index.ts', './src/extra.ts'],
        srcDir: './src',
        tsconfigPath: './tsconfig.build.json',
        outDir,
        ...options,
      }),
    ),
  )
  return outDir
}

describe('check internal declarations build output', () => {
  it('should build the same output', async () => {
    for (const file of listFiles(distDir)) {
      await expect(
        readFileSync(`${distDir}/${file}`, 'utf8'),
      ).toMatchFileSnapshot(`${rootDir}/snap/${file}`)
    }
    expect(listFiles(distDir)).toEqual(listFiles(`${rootDir}/snap`))
  })

  it('should keep @internal members only in the internal declarations', () => {
    const internal = readDeclarations(`${distDir}/internal`)
    expect(Object.keys(internal)).toEqual([
      'Head.dev.d.ts',
      'extended.d.ts',
      'extra.d.ts',
      'hmr/index.d.ts',
      'index.d.ts',
      'nested/paths.d.ts',
      'self.d.ts',
      'specifiers.d.ts',
    ])
    expect(internal['index.d.ts']).toContain('_pending: Map<string, Match>;')
    expect(internal['index.d.ts']).toContain('_strictParams')
    expect(internal['index.d.ts']).toContain('createMatch')
    expect(internal['extra.d.ts']).toContain('extraInternal')
    expect(internal['extra.d.ts']).toContain("from './index.js'")

    for (const dir of ['esm', 'cjs']) {
      for (const content of Object.values(
        readDeclarations(`${distDir}/${dir}`),
      )) {
        expect(content).not.toMatch(
          /@internal|_pending|_strictParams|createMatch|extraInternal/,
        )
      }
    }
  })

  it('should keep tsconfig path specifiers in every declaration set', () => {
    for (const dir of ['esm', 'cjs', 'internal']) {
      const declarations = readDeclarations(`${distDir}/${dir}`)
      const file = dir === 'cjs' ? 'self.d.cts' : 'self.d.ts'
      expect(declarations[file], dir).toContain(
        "from '@tanstack/integration-internal-declarations'",
      )
    }
  })

  it('should add extensions to dotted and directory specifiers', () => {
    for (const dir of ['esm', 'cjs', 'internal']) {
      const extension = dir === 'cjs' ? 'cjs' : 'js'
      const file = dir === 'cjs' ? 'specifiers.d.cts' : 'specifiers.d.ts'
      const content = readDeclarations(`${distDir}/${dir}`)[file]
      expect(content, dir).toContain(`from './Head.dev.${extension}'`)
      expect(content, dir).toContain(`from './hmr/index.${extension}'`)
      expect(content, dir).toContain(`import('./Head.dev.${extension}')`)
      expect(content, dir).toContain(`import('./hmr/index.${extension}')`)
    }
  })

  it('should keep `.js` specifiers, as `.cjs` in the CJS set', () => {
    for (const dir of ['esm', 'cjs', 'internal']) {
      const extension = dir === 'cjs' ? 'cjs' : 'js'
      const file = dir === 'cjs' ? 'extended.d.cts' : 'extended.d.ts'
      expect(readDeclarations(`${distDir}/${dir}`)[file], dir).toBe(
        [
          `export { headMode } from './Head.dev.${extension}';`,
          `export { joinPaths } from './nested/paths.${extension}';`,
          `export type LazyPaths = typeof import('./nested/paths.${extension}');`,
          '',
        ].join('\n'),
      )
    }
  })

  it('should resolve every relative specifier in the declarations', () => {
    const rootNames = [
      `${distDir}/esm/specifiers.d.ts`,
      `${distDir}/cjs/specifiers.d.cts`,
      `${distDir}/internal/specifiers.d.ts`,
      `${distDir}/esm/extended.d.ts`,
      `${distDir}/cjs/extended.d.cts`,
      `${distDir}/internal/extended.d.ts`,
    ]
    const program = ts.createProgram(rootNames, {
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
      noEmit: true,
      skipLibCheck: false,
      strict: true,
    })
    const diagnostics = ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) =>
        ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
      )
    expect(diagnostics).toEqual([])
  })

  it('should not change the other output when the option is off', async () => {
    const outDir = await buildVariant({ internalDeclarations: false })

    expect(listFiles(outDir)).toEqual(
      listFiles(distDir).filter((file) => !file.startsWith('internal/')),
    )
    // Source maps hold paths relative to the output directory, so only
    // compare the code and declarations.
    for (const file of listFiles(outDir).filter((f) => !f.endsWith('.map'))) {
      expect(readFileSync(join(outDir, file), 'utf8'), file).toBe(
        readFileSync(join(distDir, file), 'utf8'),
      )
    }
  })

  it('should write to a custom directory without CJS output', async () => {
    const outDir = await buildVariant({
      cjs: false,
      internalDeclarations: { dir: 'types-internal' },
    })

    expect(readdirSync(outDir).sort()).toEqual(['esm', 'types-internal'])
    expect(readDeclarations(`${outDir}/types-internal`)).toEqual(
      readDeclarations(`${distDir}/internal`),
    )
    expect(readDeclarations(`${outDir}/esm`)).toEqual(
      readDeclarations(`${distDir}/esm`),
    )
  })

  it('should match the ESM declarations when the tsconfig keeps @internal', async () => {
    const outDir = await buildVariant({
      tsconfigPath: undefined,
      internalDeclarations: true,
    })

    expect(readDeclarations(`${outDir}/internal`)).toEqual(
      readDeclarations(`${distDir}/internal`),
    )
    expect(readDeclarations(`${outDir}/esm`)).toEqual(
      readDeclarations(`${distDir}/internal`),
    )
  })
})
