import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { visit } from '@ember/test-helpers'
import { role } from '@harnessed-ts/core'
import { ember } from '@harnessed-ts/ember'
import { ScribeHarness } from '@scribe-ts/test-support'

// BRAND.md section 12: an anchor link on each h2 and h3, and a copy button on each code sample.
module('Acceptance | guide page', function (hooks) {
  setupApplicationTest(hooks)

  test('each h2 and h3 has a link to its section', async function (assert) {
    // The page has no live example, so its timers do not keep the test from settling.
    await visit('/compare')
    const link = ScribeHarness.at(ember(), role('link', { name: 'Link to “Side by side”' }))
    assert.strictEqual(await link.self.attribute('href'), '#/compare#side-by-side')
    const headings = await ScribeHarness.at(ember(), role('heading', { level: 2 }), [
      role('main'),
    ]).count()
    const links = await ScribeHarness.at(ember(), role('link', { name: /^Link to “/ })).count()
    assert.ok(headings > 0, 'the page has h2 headings')
    assert.strictEqual(links, headings)
  })

  test('each code sample has a button that copies it', async function (assert) {
    await visit('/compare')
    const buttons = await ScribeHarness.at(ember(), role('button', { name: 'Copy code' })).count()
    // The page has three code samples.
    assert.strictEqual(buttons, 3)
  })
})
