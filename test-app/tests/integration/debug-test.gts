import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { SwitchyardDebug } from '@switchyard-ts/ember/debug'
import { OrderFlow } from 'test-app/machines'
import { DebugHarness } from 'test-app/tests/harnesses'

module('<SwitchyardDebug>', function (hooks) {
  setupRenderingTest(hooks)

  test('draws the live statechart and follows transitions', async function () {
    const order = new OrderFlow()
    await render(<template><SwitchyardDebug @machine={{order}} data-test-debug /></template>)
    const debug = new DebugHarness(ember())

    // The `should` retries until ELK draws the diagram.
    await debug.active.should.eql(['pending'])
    order.ship()
    await debug.active.should.eql(['shipped'])
  })
})
