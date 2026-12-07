import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, settled } from '@ember/test-helpers'
import { ember } from '@harnessed-ts/ember'
import Component from '@glimmer/component'
import type Owner from '@ember/owner'
import Service, { service } from '@ember/service'
import { tracked } from '@glimmer/tracking'
import { on } from '@ember/modifier'
import { can, machine, matches, send } from '@switchyard-ts/ember'
import { machineResource } from '@switchyard-ts/ember/resource'
import { Fetch, FetchState, Session, Timer } from 'test-app/machines'
import { MachineViewHarness } from 'test-app/tests/harnesses'

let lastFetch: Fetch | undefined

class FetchView extends Component {
  fetch = machine(this, new Fetch())

  constructor(owner: Owner, args: object) {
    super(owner, args)
    lastFetch = this.fetch
  }

  <template>
    <p data-test-state>{{this.fetch.state.label}}</p>
    {{#if (matches this.fetch FetchState.Done)}}<p data-test-data>{{this.fetch.data}}</p>{{/if}}
    <button
      type="button"
      data-test-fetch
      disabled={{if (can this.fetch FetchState.Loading via=this.fetch.fetch) false true}}
      {{on "click" (send this.fetch "fetch")}}
    >Fetch</button>
    <button
      type="button"
      data-test-load
      disabled={{if (can this.fetch FetchState.Loading) false true}}
    >Load</button>
  </template>
}

class TimerView extends Component {
  timer = machine(this, new Timer())

  <template>
    <p data-test-state>{{this.timer.state.label}}</p>
    <button type="button" data-test-fetch {{on "click" (send this.timer "fetch")}}>Go</button>
  </template>
}

class Toggle {
  @tracked show = true
}

class AuthService extends Service {
  session = machine(this, new Session())
}

class Greeting extends Component {
  @service declare auth: AuthService

  <template>
    <p data-test-greeting>{{if this.auth.session.user this.auth.session.user "nobody"}}</p>
  </template>
}

class LoginButton extends Component {
  @service declare auth: AuthService

  <template>
    <button type="button" data-test-login {{on "click" (send this.auth.session "login" "ada")}}>
      Log in
    </button>
  </template>
}

module('@switchyard-ts/ember', function (hooks) {
  setupRenderingTest(hooks)

  const view = () => new MachineViewHarness(ember())

  test('templates re-render on transitions, and settled() waits for @invoke', async function () {
    await render(<template><div data-test-view><FetchView /></div></template>)
    await view().state.should.equal('Idle')
    await view().canFetch.should.be.true()
    await view().canLoad.should.be.true()

    await view().fetch()

    await view().state.should.equal('Done')
    await view().data.should.equal('loaded')
    await view().canFetch.should.be.false()
    // refetch can still enter Loading; fetch can't
    await view().canLoad.should.be.true()
  })

  test('settled() waits for @after timers', async function () {
    await render(<template><div data-test-view><TimerView /></div></template>)
    await view().fetch()
    await view().state.should.equal('Timedout')
  })

  test('destroying the owner stops the machine', async function (assert) {
    const toggle = new Toggle()
    await render(<template>{{#if toggle.show}}<FetchView />{{/if}}</template>)
    assert.strictEqual(lastFetch?.status, 'active')
    toggle.show = false
    await settled()
    assert.strictEqual(lastFetch?.status, 'stopped')
  })

  test('machineResource ties a machine to a template block', async function () {
    await render(<template>
      <div data-test-view>
        {{#let (machineResource Fetch) as |m|}}
          <p data-test-state>{{m.state.label}}</p>
          <button type="button" data-test-fetch {{on "click" (send m "fetch")}}>Fetch</button>
        {{/let}}
      </div>
    </template>)
    await view().state.should.equal('Idle')
    await view().fetch()
    await view().state.should.equal('Done')
  })

  test('a machine on a service is shared by every component that injects it', async function () {
    this.owner.register('service:auth', AuthService)
    await render(<template><div data-test-view><Greeting /><LoginButton /></div></template>)
    await view().greeting.should.equal('nobody')
    await view().login()
    await view().greeting.should.equal('ada')
  })
})
