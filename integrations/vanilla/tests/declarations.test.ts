import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { tanstackViteConfig } from '@tanstack/vite-config'
import { build, mergeConfig } from 'vite'
import { afterEach, describe, expect, it } from 'vitest'
import type { Options } from '@tanstack/vite-config'

let root: string | undefined

afterEach(() => {
  if (root) {
    rmSync(root, { recursive: true, force: true })
    root = undefined
  }
})

/** Builds a package with these source files, and returns a reader for `dist`. */
async function buildPackage(
  files: Record<string, string>,
  options: Partial<Options> = {},
) {
  const dir = realpathSync(
    mkdtempSync(join(tmpdir(), 'tanstack-declarations-')),
  )
  root = dir
  const allFiles = {
    'package.json': JSON.stringify({ name: 'fixture', type: 'module' }),
    'tsconfig.json': JSON.stringify({
      compilerOptions: {
        module: 'esnext',
        moduleResolution: 'bundler',
        strict: true,
        types: [],
      },
      include: ['src'],
    }),
    ...files,
  }
  for (const [file, content] of Object.entries(allFiles)) {
    mkdirSync(dirname(join(dir, file)), { recursive: true })
    writeFileSync(join(dir, file), content)
  }

  await build(
    mergeConfig(
      {
        root: dir,
        configFile: false,
        logLevel: 'silent',
        plugins: [
          {
            // Stands in for the framework's Vite plugin
            name: 'compile-components',
            enforce: 'pre',
            transform: (_: string, id: string) =>
              /\.(?:vue|svelte)$/.test(id)
                ? { code: 'export default {}', map: null, moduleType: 'js' }
                : undefined,
          },
        ],
      },
      tanstackViteConfig({
        entry: './src/index.ts',
        srcDir: './src',
        ...options,
      }),
    ),
  )

  return {
    exists: (file: string) => existsSync(join(dir, 'dist', file)),
    read: (file: string) => readFileSync(join(dir, 'dist', file), 'utf8'),
  }
}

describe('declarations', () => {
  it('should fail the build on a type error, before writing files', async () => {
    await expect(
      buildPackage({ 'src/index.ts': "export const count: number = 'one'\n" }),
    ).rejects.toThrow(/TS2322/)
    expect(existsSync(join(root!, 'dist'))).toBe(false)
  })

  it('should not report files from an earlier build', async () => {
    const dist = await buildPackage(
      {
        'package.json': JSON.stringify({
          name: 'fixture',
          type: 'module',
          imports: { '#fallback': './dist/esm/fallback.js' },
        }),
        'tsconfig.json': JSON.stringify({
          compilerOptions: {
            allowJs: true,
            composite: true,
            module: 'esnext',
            moduleResolution: 'bundler',
            rootDir: './src',
            strict: true,
            types: [],
          },
          include: ['src'],
        }),
        'dist/esm/fallback.js': 'export const fallback = 1\n',
        'src/fallback.ts': 'export const fallback = 1\n',
        'src/index.ts':
          "export { fallback } from '#fallback'\nexport * as own from './fallback'\n",
      },
      { externalDeps: ['#fallback'] },
    )
    expect(dist.read('esm/index.d.ts')).toContain("from '#fallback'")
  })

  it('should leave out excluded files', async () => {
    const dist = await buildPackage(
      {
        'src/index.ts': 'export const one = 1\n',
        'src/tests/setup.ts': 'export const setup = 1\n',
        'src/fixture.ts': 'export const fixture = 1\n',
      },
      { exclude: ['./src/tests/', './src/fixture.ts'] },
    )
    expect(dist.exists('esm/index.d.ts')).toBe(true)
    expect(dist.exists('esm/tests/setup.d.ts')).toBe(false)
    expect(dist.exists('esm/fixture.d.ts')).toBe(false)
  })

  it('should add extensions to side-effect imports', async () => {
    const dist = await buildPackage({
      'src/index.ts':
        "import './register'\nimport './hmr'\nexport const one = 1\n",
      'src/register.ts': 'export {}\ndeclare global { var registered: true }\n',
      'src/hmr/index.ts': 'export {}\n',
    })
    expect(dist.read('esm/index.d.ts')).toContain("import './register.js'")
    expect(dist.read('esm/index.d.ts')).toContain("import './hmr/index.js'")
    expect(dist.read('cjs/index.d.cts')).toContain("import './register.cjs'")
  })

  it('should write declarations for JSON modules', async () => {
    const dist = await buildPackage({
      'src/index.ts':
        "import data from './data.json'\nexport type Data = typeof data\nexport const names = data.names\n",
      'src/data.json': '{ "names": ["one"] }\n',
    })
    expect(dist.read('esm/index.d.ts')).toContain("from './data.json'")
    expect(dist.read('esm/data.json.d.ts')).toBe(
      'declare const _default: { "names": ["one"] };\nexport default _default;\n',
    )
  })

  it('should explain how to get declarations for Vue components', async () => {
    await expect(
      buildPackage({
        'src/index.ts': "export { default as App } from './App.vue'\n",
        'src/App.vue': '<template><p /></template>\n',
        'src/shim.d.ts':
          "declare module '*.vue' {\n  const component: object\n  export default component\n}\n",
      }),
    ).rejects.toThrow(/No declarations for src\/App\.vue.*@vue\/content-mapper/)
  })

  it('should write a generic declaration for Svelte components', async () => {
    const dist = await buildPackage({
      'src/index.ts': "export { default as App } from './App.svelte'\n",
      'src/App.svelte': '<p></p>\n',
      'src/shim.d.ts':
        "declare module '*.svelte' {\n  const component: object\n  export default component\n}\n",
    })
    expect(dist.read('esm/index.d.ts')).toContain("from './App.svelte'")
    expect(dist.read('esm/App.svelte.d.ts')).toBe(
      "export { SvelteComponent as default } from 'svelte';\n",
    )
  })
})
