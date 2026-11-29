import { tanstackViteConfig } from '@tanstack/vite-config'
import { defineConfig, mergeConfig } from 'vitest/config'

const config = defineConfig({
  test: {
    name: 'internal-declarations-integration',
    watch: false,
  },
})

export default mergeConfig(
  config,
  tanstackViteConfig({
    entry: ['./src/index.ts', './src/extra.ts'],
    srcDir: './src',
    tsconfigPath: './tsconfig.build.json',
    internalDeclarations: true,
  }),
)
