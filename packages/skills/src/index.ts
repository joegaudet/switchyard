// Copies the shipped skills and rules into a repo's .claude/.
import { cpSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

// `assets/skills` goes to `.claude/skills`, and `assets/rules` to `.claude/rules`.
const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets')

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  )
}

/**
 * Writes the skills into `<repo>/.claude/skills/` and the rules into `<repo>/.claude/rules/`,
 * replacing older copies. Returns the paths.
 */
export function install(repo: string, { dryRun = false }: { dryRun?: boolean } = {}): string[] {
  const target = join(repo, '.claude')
  const written = files(assets).map(f => join(target, relative(assets, f)))
  if (!dryRun) cpSync(assets, target, { recursive: true })
  return written
}
