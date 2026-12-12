// The registry of this repo: copy.config.json gives the parts of Switchyard that an app can
// own (the Ember components, the resource, the ember-concurrency adapter and the inspector
// connector), and a copy of each one has every file that it imports.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildRegistry } from '../lib/build-registry.mjs'
import { run } from '../lib/copy.mjs'

const pkg = join(dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version
const ember = JSON.parse(readFileSync(join(pkg, '../ember/package.json'), 'utf8'))
const outDir = mkdtempSync(join(tmpdir(), 'switchyard-registry-'))
const manifest = buildRegistry({ configFile: join(pkg, 'copy.config.json'), outDir })

/** Runs `add` into a new app, and gives the app's folder and the installs that it asked for. */
async function add(...argv) {
  const cwd = mkdtempSync(join(tmpdir(), 'switchyard-app-'))
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'my-app' }))
  const installs = []
  const code = await run(['add', ...argv], {
    cwd,
    registryDir: outDir,
    isTTY: false,
    stdout: () => {},
    stderr: () => {},
    install: (pm, specs) => installs.push({ pm, specs }),
  })
  assert.equal(code, 0)
  return { cwd, installs }
}

test('the registry has the parts that an app owns, and not the Ember wiring', () => {
  assert.deepEqual(Object.keys(manifest.items), [
    'announcer',
    'debug',
    'ember-concurrency',
    'inspector',
    'resource',
  ])
  assert.equal(manifest.command, 'switchyard')
  assert.equal(manifest.config, 'switchyard.json')
  assert.equal(manifest.path, 'app/switchyard')
  assert.equal(manifest.version, version)
  // packages/ember/src/index.ts calls configure() when it loads: two copies of it would fight.
  const files = Object.values(manifest.items).flatMap(item => item.files)
  assert.ok(!files.includes('index.ts'), files.join(', '))
})

test('each file of each part is in the registry, with its dependencies', () => {
  for (const [name, item] of Object.entries(manifest.items)) {
    assert.ok(item.files.length > 0, name)
    for (const file of item.files)
      assert.ok(existsSync(join(outDir, 'files', file)), `${name}: ${file}`)
    for (const other of item.registryDependencies)
      assert.ok(manifest.items[other], `${name}: ${other}`)
    for (const dependency of item.dependencies) {
      assert.ok(manifest.dependencies[dependency], `${name}: ${dependency}`)
    }
  }
})

test('the copies keep the layout of the packages', () => {
  assert.deepEqual(manifest.items.announcer.files, ['announcer.gts'])
  assert.deepEqual(manifest.items.debug.files, ['debug.gts'])
  assert.deepEqual(manifest.items.resource.files, ['resource.ts'])
  assert.deepEqual(manifest.items['ember-concurrency'].files, ['ember-concurrency/index.ts'])
  assert.deepEqual(manifest.items.inspector.files, ['inspector/index.ts'])
})

test('the copies install the packages of this release that they import', () => {
  assert.deepEqual(manifest.items.debug.dependencies, [
    '@switchyard-ts/core',
    '@switchyard-ts/graph',
    'ember-modifier',
  ])
  assert.deepEqual(manifest.items.inspector.dependencies, [
    '@switchyard-ts/core',
    '@switchyard-ts/interop',
  ])
  assert.deepEqual(manifest.items['ember-concurrency'].dependencies, ['ember-concurrency'])
  assert.deepEqual(manifest.items.resource.dependencies, ['@switchyard-ts/core', 'ember-resources'])
  for (const name of ['@switchyard-ts/core', '@switchyard-ts/graph', '@switchyard-ts/interop'])
    assert.equal(manifest.dependencies[name], `^${version}`, name)
})

test('add debug copies the debug view into app/switchyard and installs what it imports', async () => {
  const { cwd, installs } = await add('debug')
  assert.equal(
    readFileSync(join(cwd, 'app/switchyard/debug.gts'), 'utf8'),
    readFileSync(join(pkg, '../ember/src/debug.gts'), 'utf8'),
  )
  const record = JSON.parse(readFileSync(join(cwd, 'switchyard.json'), 'utf8'))
  assert.equal(record.path, 'app/switchyard')
  assert.deepEqual(Object.keys(record.files), ['debug.gts'])
  assert.equal(installs[0].pm, 'npm')
  assert.deepEqual(installs[0].specs, [
    `@switchyard-ts/core@^${version}`,
    `@switchyard-ts/graph@^${version}`,
    `ember-modifier@${ember.dependencies['ember-modifier']}`,
  ])
})

test('add inspector copies the connector into its own folder', async () => {
  const { cwd } = await add('inspector')
  assert.equal(
    readFileSync(join(cwd, 'app/switchyard/inspector/index.ts'), 'utf8'),
    readFileSync(join(pkg, '../inspector/src/index.ts'), 'utf8'),
  )
})
