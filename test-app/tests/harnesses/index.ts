// The harnesses of the test-app tests. The test helper sets `testIdAttribute: 'data-*'`:
// `testId('test-state')` finds `data-test-state`, and `testId('state')` finds `data-state`.
//
// The test-app typechecks with legacy decorators (`@tracked`, `@service`), and the harnessed
// decorators are standard decorators. So these harnesses use no decorator syntax: `host` calls
// `Harness` as a function, and each harness finds its parts with `elementBy`.
import { ComponentHarness, Harness, role, testId, type Selector } from '@harnessed-ts/core'

/** `@Harness({ host: selector })` on `target`, as a function call. */
function host(target: abstract new (...args: never[]) => ComponentHarness, selector: Selector) {
  Harness({ host: selector })(target, {
    kind: 'class',
    name: target.name,
    addInitializer() {},
    metadata: {},
  })
}

/** A view over a machine in a test of `@switchyard-ts/ember`, inside `data-test-view`. */
export class MachineViewHarness extends ComponentHarness {
  state = () => this.elementBy(testId('test-state')).text()
  data = () => this.elementBy(testId('test-data')).text()
  greeting = () => this.elementBy(testId('test-greeting')).text()
  fetch = () => this.elementBy(testId('test-fetch')).click()
  login = () => this.elementBy(testId('test-login')).click()
  canFetch = () => this.elementBy(testId('test-fetch')).isEnabled()
  canLoad = () => this.elementBy(testId('test-load')).isEnabled()
}

/** `<SwitchyardAnnouncer>`: the live region. */
export class AnnouncerHarness extends ComponentHarness {
  text = () => this.self.text()
  live = () => this.self.attribute('aria-live')
}

/** `<SwitchyardDebug data-test-debug>`: the live statechart. */
export class DebugHarness extends ComponentHarness {
  /** The paths of the active states, in document order. SVG has no `className` string. */
  active = () =>
    this.elementBy(testId('state'))
      .map(async s =>
        ((await s.attribute('class')) ?? '').split(' ').includes('sy-active')
          ? s.attribute('data-state')
          : null,
      )
      .then(paths => paths.filter(p => p !== null))
}

/** The `/order` page. */
export class OrderPageHarness extends ComponentHarness {
  step = () => this.elementBy(testId('test-step')).text()
  ship = () => this.elementBy(role('button', { name: 'Ship' })).click()
}

host(MachineViewHarness, testId('test-view'))
host(AnnouncerHarness, role('status'))
host(DebugHarness, testId('test-debug'))
host(OrderPageHarness, testId('test-order'))
