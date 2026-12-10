// @vitest-environment jsdom
import { configure } from '@harnessed-ts/core'
import { dom } from '@harnessed-ts/dom'
import '@harnessed-ts/should/register'
import userEvent from '@testing-library/user-event'
import { afterEach, it, vi } from 'vitest'
import { defineDiagramElement, mountDiagram, type SwitchyardDiagram } from '../src/viewer.js'
import { DiagramHarness } from './diagram-harness.js'
import { Fetch } from './fixtures.js'

// `testId('state')` finds `[data-state]`, the markup of the diagram.
configure({ testIdAttribute: 'data-*' })

afterEach(() => {
  vi.useRealTimers()
  document.body.replaceChildren()
})

/** A host in the page, with the `data-diagram` id of the harness. */
function host<E extends HTMLElement>(el: E): E {
  el.dataset['diagram'] = ''
  document.body.append(el)
  return el
}

/** A fetch that stays in `loading`: the harness reads after the load of `Fetch` settles. */
class PendingFetch extends Fetch {
  override load() {
    return new Promise<void>(() => {})
  }
}

const diagram = () => new DiagramHarness(dom({ user: userEvent.setup() }))

it('marks the active states and follows transitions', async () => {
  const m = new PendingFetch()
  const off = await mountDiagram(host(document.createElement('div')), m)
  await diagram().active.should.eql(['idle'])
  m.fetch('/user')
  await diagram().active.should.eql(['loading', 'loading.first'])
  off()
  m.stall()
  await diagram().active.should.eql(['loading', 'loading.first'])
})

it('flashes the transition taken', async () => {
  const m = new Fetch()
  await mountDiagram(host(document.createElement('div')), m)
  // After the layout: ELK's own scheduling uses setTimeout.
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  m.fetch('/user')
  await diagram().taken.should.equal('fetch')
  vi.advanceTimersByTime(600)
  await diagram().taken.should.be.undefined()
})

it('<switchyard-diagram> draws the machine assigned to it', async () => {
  defineDiagramElement()
  const el = host(document.createElement('switchyard-diagram') as SwitchyardDiagram)
  el.machine = new Fetch()
  await diagram().drawn()
  await diagram().active.should.eql(['idle'])
})
