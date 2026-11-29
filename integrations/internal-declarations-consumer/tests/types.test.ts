import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')

function typeCheck(
  customConditions: Array<string>,
  rootNames: Array<string> = [`${rootDir}/src/index.ts`],
  overrides: ts.CompilerOptions = {},
) {
  const { config } = ts.readConfigFile(
    `${rootDir}/tsconfig.json`,
    ts.sys.readFile,
  )
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, rootDir)
  const program = ts.createProgram(rootNames, {
    ...options,
    ...overrides,
    customConditions,
  })
  return ts
    .getPreEmitDiagnostics(program)
    .map((diagnostic) =>
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    )
}

describe('check a sibling that reads @internal members', () => {
  it('should type-check with the custom condition', () => {
    expect(typeCheck(['tanstack-internal'])).toEqual([])
  })

  it('should fail to type-check without the custom condition', () => {
    expect(typeCheck([])).toEqual([
      `Module '"@tanstack/integration-internal-declarations/extra"' has no exported member 'extraInternal'.`,
      `Property '_pending' does not exist on type 'Router'.`,
      `Property '_strictParams' does not exist on type 'Match'.`,
    ])
  })

  it('should load one declaration tree for ESM and CJS files', () => {
    const mixed = [
      `${rootDir}/tests/mixed/esm.mts`,
      `${rootDir}/tests/mixed/cjs.cts`,
    ]
    const nodeNext = {
      module: ts.ModuleKind.NodeNext,
      moduleResolution: ts.ModuleResolutionKind.NodeNext,
    }
    expect(typeCheck(['tanstack-internal'], mixed, nodeNext)).toEqual([])
  })
})
