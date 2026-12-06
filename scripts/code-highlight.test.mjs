// The site (docs/site) and the guide (docs-app) highlight their code blocks with Prism. Prism
// colours a block only when the page loads the grammar of the block's `language-*` class. This
// test finds a block with no language, and a language whose grammar the page does not load.
// Run with `node --test scripts/*.test.mjs`.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const root = new URL('..', import.meta.url).pathname
// Prism's core has these grammars. A component script adds each other one.
const CORE = ['markup', 'html', 'css', 'clike', 'javascript', 'plaintext', 'text']

/** The grammars that a page loads: Prism's core and each component script. */
const grammars = html =>
  new Set([...CORE, ...[...html.matchAll(/prism-([\w-]+)\.min\.js/g)].map(match => match[1])])

/** The language of each code block (`<pre><code class="language-…">`), or '' for none. */
const blockLanguages = text =>
  [...text.matchAll(/<pre\b[^>]*>\s*<code\b([^>]*)>/g)].map(
    ([, attrs]) => attrs.match(/class="language-([\w-]+)"/)?.[1] ?? '',
  )

const problems = (languages, loaded, where) =>
  languages.flatMap(lang =>
    !lang
      ? [`${where}: a code block names no language`]
      : loaded.has(lang)
        ? []
        : [`${where}: no Prism grammar loads for language-${lang}`],
  )

test('the site loads a Prism grammar for the language of each code block', () => {
  const html = readFileSync(join(root, 'docs', 'site', 'index.html'), 'utf8')
  const languages = blockLanguages(html)
  assert.ok(languages.length > 0)
  assert.deepEqual(problems(languages, grammars(html), 'docs/site/index.html'), [])
})

test('the guide loads a Prism grammar for the language of each code block', () => {
  const loaded = grammars(readFileSync(join(root, 'docs-app', 'index.html'), 'utf8'))
  const app = join(root, 'docs-app', 'app')
  const files = readdirSync(app, { recursive: true }).filter(file => /\.(gts|gjs|hbs)$/.test(file))
  const found = files.flatMap(file =>
    problems(blockLanguages(readFileSync(join(app, file), 'utf8')), loaded, `docs-app/app/${file}`),
  )
  assert.deepEqual(found, [])
})
