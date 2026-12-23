import { statSync } from 'node:fs'
import { join, resolve } from 'node:path'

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

export function ensureImportFileExtension({
  content,
  extension,
  sourceDir,
}: {
  content: string
  extension: string
  /** Source directory of the module that the declaration was emitted for */
  sourceDir: string
}): string {
  const addExtension = (specifier: string) => {
    // Without a dot after the leading `./` and `../` segments
    const extensionless = /^(?:\.\.?\/)+[^.]+$/.test(specifier)
    // Already points at a script, e.g. `./foo.js`
    const scriptExtension = /\.[cm]?[jt]sx?$/.test(specifier)

    // In the CJS set, `./foo.js` for `foo.ts` becomes `./foo.cjs`, because
    // its declaration is `foo.d.cts`. Only TypeScript sources count: a `.js`
    // source, with `allowJs` or with a hand-written `.d.ts`, is kept as
    // written.
    if (extension === 'cjs' && specifier.endsWith('.js')) {
      const base = specifier.slice(0, -'.js'.length)
      const target = resolve(sourceDir, base)
      if (isFile(`${target}.ts`) || isFile(`${target}.tsx`)) {
        return `${base}.cjs`
      }
    }

    const target = scriptExtension
      ? undefined
      : findSourceTarget(sourceDir, specifier)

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

  // replace e.g. `import './foo'` with `import './foo.js'`
  content = content.replace(
    /^(\s*import\s+['"])((?:\.\.?\/)+[^'"]+)(?=['"])/gm,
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
