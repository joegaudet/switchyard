import { module, test } from 'qunit'

/**
 * The guide and the CLI agree. Each part that `npx @switchyard-ts/cli add` copies has its copy
 * command on the guide page that documents the part, and each copy command in the guide names
 * parts that the CLI has. The parts come from the CLI's manifest (packages/cli/registry, which
 * `pnpm build` writes).
 */
const pages = import.meta.glob<string>('../../app/templates/*.gts', {
  query: '?raw',
  import: 'default',
  eager: true,
})
const manifests = Object.values(
  import.meta.glob<{ items: Record<string, unknown> }>(
    '../../../packages/cli/registry/manifest.json',
    { import: 'default', eager: true },
  ),
)

/** The guide page (its route) that documents each part. */
const PAGE_OF: Record<string, string> = {
  announcer: 'accessibility',
  debug: 'diagrams',
  'ember-concurrency': 'ember-concurrency',
  inspector: 'interop',
  resource: 'ember',
}

const source = (route: string): string => pages[`../../app/templates/${route}.gts`] ?? ''

/** The names in each copy command. Flags, file names and comments are not names. */
const copyCommands = (text: string): string[][] =>
  [
    ...text.matchAll(/(?:npx @switchyard-ts\/cli(?:@[\w.-]+)?|npx switchyard) add ([^\n<`#&]+)/g),
  ].map(match => match[1]!.split(/\s+/).filter(arg => /^[a-z][a-z-]*$/.test(arg)))

module('Unit | copy commands', function () {
  test('the CLI’s manifest is built', function (assert) {
    assert.strictEqual(manifests.length, 1, 'run `pnpm build` to write packages/cli/registry')
  })

  test('each part of the CLI has a guide page', function (assert) {
    assert.deepEqual(Object.keys(manifests[0]?.items ?? {}).sort(), Object.keys(PAGE_OF).sort())
  })

  test('the page of each part has its copy command', function (assert) {
    for (const [part, route] of Object.entries(PAGE_OF)) {
      assert.true(
        copyCommands(source(route)).some(names => names.includes(part)),
        `${route}.gts has no copy command for ${part}`,
      )
    }
  })

  test('every copy command names parts that the CLI has', function (assert) {
    const items = manifests[0]?.items ?? {}
    let checked = 0
    for (const [path, text] of Object.entries(pages)) {
      for (const names of copyCommands(text)) {
        for (const name of names) {
          checked++
          assert.true(name in items, `${path}: ${name}`)
        }
      }
    }
    assert.true(checked > 5, `checked ${checked} names`)
  })
})
