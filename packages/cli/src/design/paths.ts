// Where the design files of this package are, in the source tree and in the built package.
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

function first(...candidates: string[]): string {
  const found = candidates.map(c => resolve(here, c)).find(existsSync)
  if (!found) throw new Error(`@switchyard-ts/cli: none of ${candidates.join(', ')} is in ${here}`)
  return found
}

/** The contract module that a design imports, for the bundler. */
export const contractModule = first('../design.ts', './design.js')
/** The contract's types, for the type check. */
export const contractTypes = first('../design.ts', './design.d.ts')
/** The page script. */
export const playerModule = first('./player.ts', './design/player.js')
/** The page template and the starter design. */
export const assets = first('../../assets/design', '../assets/design')
