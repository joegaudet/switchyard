import { module, test } from 'qunit'
import { setupApplicationTest } from 'ember-qunit'
import { currentURL, visit } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { OrderPageHarness } from 'test-app/tests/harnesses'

module('bindField as a query param', function (hooks) {
  setupApplicationTest(hooks)

  const page = () => new OrderPageHarness(ember())

  test('the URL restores the machine', async function () {
    await visit('/order?step=shipped')
    await page().step.should.equal('Shipped')
  })

  test('a transition updates the URL', async function (assert) {
    await visit('/order')
    await page().step.should.equal('Pending')
    await page().ship()
    await page().step.should.equal('Shipped')
    assert.strictEqual(currentURL(), '/order?step=shipped')
  })
})
