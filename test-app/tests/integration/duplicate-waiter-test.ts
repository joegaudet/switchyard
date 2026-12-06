import { module, test } from 'qunit'
import { registerWarnHandler } from '@ember/debug'
import { settled } from '@ember/test-helpers'
import { getPendingWaiterState } from '@ember/test-waiters'
import { after, Machine, State, transition } from '@switchyard-ts/core'
import { machine } from '@switchyard-ts/ember'

class TimerState extends State {
  declare private readonly brand: never
  static Waiting = TimerState.of('waiting')
  static Done = TimerState.of('done')
}

class LongTimer extends Machine<TimerState> {
  @after(60_000, { from: TimerState.Waiting, to: TimerState.Done })
  timeout() {}

  @transition({ from: TimerState.Waiting, to: TimerState.Done })
  finish() {}
}

module('@switchyard-ts/ember | duplicate copies', function () {
  test('each adapter copy keeps its timer waiter without a duplicate-name warning', async function (assert) {
    const warnings: string[] = []
    let capture = true
    registerWarnHandler((message, options, next) => {
      if (capture && options?.id === '@ember/test-waiters.duplicate-waiter-name') {
        warnings.push(message)
      } else {
        next(message, options)
      }
    })

    const pending = getPendingWaiterState().pending
    const first = new LongTimer().start()
    let second: LongTimer | undefined
    try {
      assert.strictEqual(
        getPendingWaiterState().pending,
        pending + 1,
        'the first copy tracks its timer',
      )
      // The package import uses dist; the source import evaluates a second actual adapter copy.
      const copy = await import('../../../packages/ember/src/index')
      assert.notStrictEqual(copy.machine, machine, 'the adapter module evaluated twice')
      second = new LongTimer().start()

      assert.deepEqual(warnings, [], 'no duplicate waiter name')
      assert.strictEqual(
        getPendingWaiterState().pending,
        pending + 2,
        'both copies track pending timers',
      )
      first.finish()
      assert.strictEqual(
        getPendingWaiterState().pending,
        pending + 1,
        'finishing the first keeps the second pending',
      )
      second.finish()
      await settled()
      assert.strictEqual(getPendingWaiterState().pending, pending, 'both timer tokens are released')
      assert.true(first.matches(TimerState.Done))
      assert.true(second.matches(TimerState.Done))
    } finally {
      capture = false
      first.stop()
      second?.stop()
    }
  })
})
