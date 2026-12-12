#!/usr/bin/env node
import { run } from './index.js'

// `add`, `list` and `--version` go to the copy engine, lib/copy.mjs: the same file in each Ember
// Workbench library. It copies the source of a part into an app from registry/, which the build
// writes. The import is not bundled, so the engine finds registry/ next to its own folder.
const COPY_COMMANDS = ['add', 'list', '--version', '-v']

const argv = process.argv.slice(2)
if (COPY_COMMANDS.includes(argv[0] ?? '')) {
  const engine = (await import(new URL('../lib/copy.mjs', import.meta.url).href)) as {
    run(argv: string[]): Promise<number>
  }
  try {
    process.exitCode = await engine.run(argv)
  } catch (error) {
    process.stderr.write(`switchyard: ${(error as Error).message}\n`)
    process.exitCode = 1
  }
} else process.exitCode = await run(argv, process.stdout)
