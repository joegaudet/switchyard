// @vitest-environment jsdom
// The "Assertions and time" sample of the testing guide (docs-app/app/templates/testing.gts).
import { ByRole, ByTestId, ComponentHarness, Harness, testId, type Query } from '@harnessed-ts/core'
import { dom } from '@harnessed-ts/dom'
import userEvent from '@testing-library/user-event'
import { after, Machine, State, transition } from '@switchyard-ts/core'
import { useManualClock } from '@switchyard-ts/test'
import { it } from 'vitest'

class Attempt extends State {
  declare private readonly brand: never
  static Idle = Attempt.of('idle')
  static Loading = Attempt.of('loading')
  static Failed = Attempt.of('failed')
  static Retrying = Attempt.of('retrying')
}

class Fetch extends Machine<Attempt> {
  @transition({ from: Attempt.Idle, to: Attempt.Loading })
  fetch() {}

  @transition({ from: Attempt.Loading, to: Attempt.Failed })
  reject() {}

  @after(3000, { from: Attempt.Failed, to: Attempt.Retrying })
  retry() {}
}

@Harness({ host: testId('fetcher') })
class FetcherHarness extends ComponentHarness {
  @ByRole('button', { name: 'Fetch' }) private accessor fetchButton!: Query
  @ByTestId('status') private accessor statusLine!: Query

  fetch = () => this.fetchButton.click()
  status = () => this.statusLine.text()
}

/** A plain-DOM UI over the machine. The server rejects each request. */
function renderFetcher() {
  const machine = new Fetch()
  document.body.innerHTML = `
    <section data-testid="fetcher"><p data-testid="status"></p><button>Fetch</button></section>`
  const status = document.querySelector('[data-testid=status]')!
  machine.subscribe(() => void (status.textContent = machine.state.value))
  document.querySelector('button')!.addEventListener('click', () => {
    machine.fetch()
    machine.reject()
  })
  return new FetcherHarness(dom({ user: userEvent.setup() }))
}

it('retries 3 seconds after a failure', async () => {
  const clock = useManualClock(Fetch)
  const fetcher = renderFetcher()
  await fetcher.fetch()
  await fetcher.status.should.equal('failed')
  clock.advance(3000)
  await fetcher.status.should.equal('retrying')
})
