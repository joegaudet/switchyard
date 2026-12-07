import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, settled } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import { SwitchyardAnnouncer } from '@switchyard-ts/ember'
import { OrderFlow } from 'test-app/machines'
import { AnnouncerHarness } from 'test-app/tests/harnesses'

module('<SwitchyardAnnouncer>', function (hooks) {
  setupRenderingTest(hooks)

  test('announces each state that has a message, in a polite live region', async function () {
    const order = new OrderFlow().start()
    const messages = { shipped: 'Your order has shipped', delivered: 'Delivered' }
    await render(<template><SwitchyardAnnouncer @machine={{order}} @messages={{messages}} /></template>)
    const announcer = new AnnouncerHarness(ember())

    await announcer.live.should.equal('polite')
    await announcer.text.should.equal('')
    order.ship()
    await settled()
    await announcer.text.should.equal('Your order has shipped')
    order.deliver()
    await settled()
    await announcer.text.should.equal('Delivered')
  })
})
