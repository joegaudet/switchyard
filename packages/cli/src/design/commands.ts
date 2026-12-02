// `switchyard design new|check|build`.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { analyzeDesign, DESIGN_FILES, DesignError } from './analyze.js'
import { artifactCopy, buildDesign } from './page.js'
import { assets } from './paths.js'

/** The flags of the design commands. */
export interface DesignFlags {
  title?: string
  class?: string
  owner?: string
  date?: string
  out?: string
  artifact?: string
  legacy?: boolean
}

/** Starts a design from the template. */
export function newDesign(dir: string, flags: DesignFlags): string {
  const { title, owner } = flags
  const cls = flags.class
  if (!title || !cls || !owner)
    throw new DesignError('design new needs --title, --class and --owner.')
  if (!/^[A-Z][A-Za-z0-9]*Machine$/.test(cls))
    throw new DesignError(
      '--class must be a PascalCase name that ends in Machine, for example UploadMachine.',
    )
  const date = flags.date ?? new Date().toISOString().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new DesignError('--date must be YYYY-MM-DD.')
  if (existsSync(dir) && readdirSync(dir).length)
    throw new DesignError(`${dir} is not empty. Use a new folder.`)
  // The words go into source text (a string and a comment), so they cannot have a character
  // that ends one: a quote, a backslash, a line break, `*/`.
  for (const [flag, value] of [
    ['--title', title],
    ['--owner', owner],
  ] as const)
    if (!/^[\p{L}\p{N} .,:()&+_-]+$/u.test(value))
      throw new DesignError(
        `${flag} can have letters, digits, spaces and . , : ( ) & + _ - only. Change the words in design.ts later.`,
      )
  mkdirSync(dir, { recursive: true })
  for (const name of DESIGN_FILES)
    writeFileSync(
      join(dir, name),
      readFileSync(join(assets, 'template', name), 'utf8')
        .replaceAll('ExampleMachine', cls)
        .replaceAll('{{TITLE}}', title)
        .replaceAll('{{OWNER}}', owner)
        .replaceAll('{{DATE}}', date),
    )
  return `${dir}: ${DESIGN_FILES.join(', ')}. Write the tours first, then the model.\n`
}

/** Runs one design command; returns what to print. Throws a {@link DesignError} on a problem. */
export async function design(sub: string, dir: string, flags: DesignFlags): Promise<string> {
  dir = resolve(dir)
  const legacy = flags.legacy ?? false
  if (sub === 'new') return newDesign(dir, flags)
  if (sub === 'check') {
    const result = await analyzeDesign(dir, { legacy })
    if (result.problems.length) throw new DesignError(result.problems.map(p => `- ${p}`).join('\n'))
    const tours = result.tours.length
    return `${dir}: no problems, ${result.checks} checks pass in ${tours} tour${tours === 1 ? '' : 's'}\n`
  }
  if (sub === 'build') {
    const { html, analysis } = await buildDesign(dir, { legacy })
    const out = resolve(flags.out ?? join(dir, 'machine.html'))
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, html)
    let said = `${out}: ${Math.round(html.length / 1024)} KB, ${analysis.checks} checks pass\n`
    if (flags.artifact) {
      const copy = resolve(flags.artifact)
      mkdirSync(dirname(copy), { recursive: true })
      writeFileSync(copy, artifactCopy(html))
      said += `${copy}: the artifact copy\n`
    }
    return said
  }
  throw new DesignError(`design ${sub}: use new, check or build.`)
}
