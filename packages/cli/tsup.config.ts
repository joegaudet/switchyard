import { defineConfig } from 'tsup'

// JS only: `tsc --build` writes the declarations next to it.
export default defineConfig({
  entry: {
    index: 'src/index.ts',
    cli: 'src/cli.ts',
    vite: 'src/vite.ts',
    design: 'src/design.ts',
    'design/player': 'src/design/player.ts',
  },
  // The design that `switchyard design build` bundles the page script with.
  external: ['@design'],
  // ESM only: every target loads it, Node 22 included (`require(esm)`).
  format: ['esm'],
  target: 'es2022',
  dts: false,
  sourcemap: true,
  clean: false,
  treeshake: true,
})
