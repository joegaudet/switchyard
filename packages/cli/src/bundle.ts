// Compiles a TypeScript module with esbuild and imports it.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'

/** Options to compile and import a TypeScript module. */
export interface ImportOptions {
  /** Compile decorators with legacy semantics, as Ember apps do. */
  legacy?: boolean
  /** Called with each file the bundle was built from: the module and its relative imports. */
  watch?: (file: string) => void
  /** Module names to replace with a file, which the bundle then includes. */
  alias?: Record<string, string>
}

// The bundle lives under the project's node_modules, so its bare imports resolve there.
function cacheDir(file: string) {
  for (let dir = dirname(file); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'node_modules')))
      return join(dir, 'node_modules', '.cache', 'switchyard')
    if (dirname(dir) === dir) return join(dirname(file), '.switchyard-cache')
  }
}

/** Compiles and imports a TypeScript module; returns its exports. */
export async function importModule(
  file: string,
  { legacy = false, watch, alias = {} }: ImportOptions = {},
): Promise<Record<string, unknown>> {
  const path = resolve(file)
  const dir = cacheDir(path)
  mkdirSync(dir, { recursive: true })
  // Built every time, since any file it imports can change; named by its output, so an unchanged
  // bundle is imported from Node's module cache rather than evaluated again.
  const result = await build({
    entryPoints: [path],
    write: false,
    metafile: true,
    outdir: dir,
    bundle: true,
    packages: 'external',
    alias,
    platform: 'node',
    format: 'esm',
    target: 'es2022',
    logLevel: 'silent',
    tsconfigRaw: {
      compilerOptions: { experimentalDecorators: legacy, useDefineForClassFields: !legacy },
    },
  })
  for (const input of Object.keys(result.metafile.inputs)) watch?.(resolve(input))
  const code = result.outputFiles[0]!.contents
  const outfile = join(dir, `${createHash('sha1').update(code).digest('hex').slice(0, 12)}.mjs`)
  if (!existsSync(outfile)) writeFileSync(outfile, code)
  return (await import(pathToFileURL(outfile).href)) as Record<string, unknown>
}
