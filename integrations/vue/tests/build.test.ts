import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')

const esmExtensions = ['.js', '.js.map', '.d.ts']
const cjsExtensions = ['.cjs', '.cjs.map', '.d.cts']

const files = ['index', 'App.vue', 'components/HelloWorld.vue']

// `@vue/content-mapper` writes a hash that depends on where the project is
const readOutput = (filePath: string) =>
  readFileSync(filePath, 'utf8').replace(
    /(__VLS_ftOf: ')[^']+(?=')/g,
    '$1<hash>',
  )

describe('check Vite build output', () => {
  it('should output the same file structure', () => {
    const distFiles = readdirSync(`${rootDir}/dist`, { recursive: true })
    const snapFiles = readdirSync(`${rootDir}/snap`, { recursive: true })

    expect(distFiles).toEqual(snapFiles)
  })

  it('should build the same ESM output', () => {
    files.forEach((file) => {
      esmExtensions.forEach(async (ext) => {
        const filePath = `${rootDir}/dist/esm/${file}${ext}`
        if (!existsSync(filePath)) return
        await expect(readOutput(filePath)).toMatchFileSnapshot(
          `${rootDir}/snap/esm/${file}${ext}`,
        )
      })
    })
  })

  it('should build the same CJS output', () => {
    files.forEach((file) => {
      cjsExtensions.forEach(async (ext) => {
        const filePath = `${rootDir}/dist/cjs/${file}${ext}`
        if (!existsSync(filePath)) return
        await expect(readOutput(filePath)).toMatchFileSnapshot(
          `${rootDir}/snap/cjs/${file}${ext}`,
        )
      })
    })
  })
})
