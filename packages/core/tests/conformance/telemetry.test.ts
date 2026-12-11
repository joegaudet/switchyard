// What the inspect stream tells a telemetry listener, past events and snapshots: the life of
// invoked work, guard results, action names, unhandled events and action errors.
import { describe, expect, it } from 'vitest'
import { createInterpreter, type InspectionEvent, type MachineConfig } from '../../src/index.js'

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

function record(config: MachineConfig, options: Parameters<typeof createInterpreter>[1] = {}) {
  const seen: InspectionEvent[] = []
  const m = createInterpreter(config, options)
  m.inspect(e => void seen.push(e))
  const ofType = <T extends InspectionEvent['type']>(type: T) =>
    seen.filter((e): e is Extract<InspectionEvent, { type: T }> => e.type === type)
  return { m, seen, ofType }
}

describe('the machine name', () => {
  it('is the name option', () => {
    expect(createInterpreter({ states: { a: {} } }, { name: 'Checkout' }).name).toBe('Checkout')
  })

  it('is undefined without one', () => {
    expect(createInterpreter({ states: { a: {} } }).name).toBeUndefined()
  })
})

describe('invoked work', () => {
  const invoking = (src: () => unknown): MachineConfig => ({
    states: {
      idle: { on: { go: { target: 'busy' } } },
      busy: {
        invoke: [{ id: 'load', src, onDone: { target: 'idle' }, onError: { target: 'failed' } }],
        on: { leave: { target: 'idle' } },
      },
      failed: {},
    },
  })
  const life = (seen: InspectionEvent[]) =>
    seen.flatMap(e =>
      e.type === '@switchyard.invoke.start'
        ? [`start ${e.id} in ${e.state}`]
        : e.type === '@switchyard.invoke.end'
          ? [`${e.outcome} ${e.id} in ${e.state}`]
          : [],
    )

  it('starts, then ends as done', async () => {
    const { m, seen } = record(invoking(() => Promise.resolve(1)))
    m.start().send({ type: 'go' })
    expect(life(seen)).toEqual(['start load in busy'])
    await flush()
    expect(life(seen)).toEqual(['start load in busy', 'done load in busy'])
  })

  it('ends as error, with the error', async () => {
    const boom = new TypeError('no')
    const { m, seen, ofType } = record(invoking(() => Promise.reject(boom)))
    m.start().send({ type: 'go' })
    await flush()
    expect(life(seen)).toEqual(['start load in busy', 'error load in busy'])
    expect(ofType('@switchyard.invoke.end')[0]!.error).toBe(boom)
    expect(m.configuration).toEqual(['failed'])
  })

  it('ends as error when the source throws', () => {
    const { m, seen } = record(
      invoking(() => {
        throw new Error('no')
      }),
    )
    m.start().send({ type: 'go' })
    expect(life(seen)).toEqual(['start load in busy', 'error load in busy'])
  })

  it('ends as cancel when its state exits first', async () => {
    const { m, seen } = record(invoking(() => new Promise(() => {})))
    m.start().send({ type: 'go' }).send({ type: 'leave' })
    expect(life(seen)).toEqual(['start load in busy', 'cancel load in busy'])
    await flush()
    expect(life(seen)).toHaveLength(2)
  })

  it('ends as cancel when the machine stops', () => {
    const { m, seen } = record(invoking(() => () => {}))
    m.start().send({ type: 'go' })
    m.stop()
    expect(life(seen)).toEqual(['start load in busy', 'cancel load in busy'])
  })

  it('ends one time only: a late result after a cancel says nothing', async () => {
    let resolve!: (v: unknown) => void
    const { m, seen } = record(invoking(() => new Promise(r => (resolve = r))))
    m.start().send({ type: 'go' }).send({ type: 'leave' })
    resolve(1)
    await flush()
    expect(life(seen)).toEqual(['start load in busy', 'cancel load in busy'])
  })

  it('names the source function', () => {
    const fetchUser = () => new Promise(() => {})
    const { m, ofType } = record(invoking(fetchUser))
    m.start().send({ type: 'go' })
    expect(ofType('@switchyard.invoke.start')[0]!.src).toBe('fetchUser')
  })

  it('starts before the source runs, so a child machine nests inside', () => {
    const order: string[] = []
    const m = createInterpreter(
      invoking(() => {
        order.push('src')
        return () => {}
      }),
    )
    m.inspect(e => void (e.type === '@switchyard.invoke.start' && order.push('start')))
    m.start().send({ type: 'go' })
    expect(order).toEqual(['start', 'src'])
  })
})

describe('guards and actions', () => {
  const isReady = () => false
  const isOpen = () => true
  const log = () => {}
  const config: MachineConfig = {
    states: {
      a: {
        on: {
          go: [
            { target: 'b', guard: isReady },
            { target: 'c', guard: isOpen, actions: [log, () => {}] },
          ],
        },
      },
      b: {},
      c: {},
    },
  }

  it('reports each guard with its result', () => {
    const { m, ofType } = record(config)
    m.start().send({ type: 'go' })
    expect(
      ofType('@switchyard.guard').map(e => [e.guard, e.passed, e.source, e.targets, e.always]),
    ).toEqual([
      ['isReady', false, 'a', ['b'], false],
      ['isOpen', true, 'a', ['c'], false],
    ])
    expect(ofType('@switchyard.guard')[0]!.event.type).toBe('go')
  })

  it('does not report the guards that can() probes', () => {
    const { m, ofType } = record(config)
    m.start()
    expect(m.can({ type: 'go' })).toBe(true)
    expect(ofType('@switchyard.guard')).toEqual([])
  })

  it('marks the guard of an eventless transition', () => {
    const { m, ofType } = record({
      states: { a: { always: [{ target: 'b', guard: isReady }] }, b: {} },
    })
    m.start()
    expect(ofType('@switchyard.guard')[0]).toMatchObject({ guard: 'isReady', always: true })
  })

  it('a guard that throws is a rejection', () => {
    const { m, ofType } = record({
      states: {
        a: {
          on: {
            go: {
              target: 'b',
              guard: function explode() {
                throw new Error('no')
              },
            },
          },
        },
        b: {},
      },
    })
    m.start().send({ type: 'go' })
    expect(ofType('@switchyard.guard')[0]).toMatchObject({ guard: 'explode', passed: false })
  })

  it('names the guard and the actions of each transition in the microstep', () => {
    const { m, ofType } = record(config)
    m.start().send({ type: 'go' })
    expect(ofType('@xstate.microstep')[0]!.transitions).toEqual([
      { source: 'a', targets: ['c'], guard: 'isOpen', actions: ['log'] },
    ])
  })

  it('leaves the names out when the config has none', () => {
    const { m, ofType } = record({ states: { a: { on: { go: { target: 'b' } } }, b: {} } })
    m.start().send({ type: 'go' })
    expect(ofType('@xstate.microstep')[0]!.transitions).toEqual([{ source: 'a', targets: ['b'] }])
  })
})

describe('unhandled events and action errors', () => {
  it('reports an external event that no transition handles', () => {
    const handled: string[] = []
    const { m, ofType } = record(
      { states: { a: { on: { go: { target: 'b' } } }, b: {} } },
      { onUnhandled: e => void handled.push(e.type) },
    )
    m.start().send({ type: 'nope' }).send({ type: 'go' })
    expect(ofType('@switchyard.unhandled').map(e => [e.event.type, e.configuration])).toEqual([
      ['nope', ['a']],
    ])
    expect(handled).toEqual(['nope'])
  })

  it('reports the action that threw, and still raises error.execution', () => {
    const boom = new RangeError('no')
    const { m, ofType } = record({
      states: {
        a: {
          on: {
            go: {
              target: 'b',
              actions: [
                () => {},
                function save() {
                  throw boom
                },
              ],
            },
            'error.execution': { target: 'c' },
          },
        },
        b: { on: { 'error.execution': { target: 'c' } } },
        c: {},
      },
    })
    m.start().send({ type: 'go' })
    const [error] = ofType('@switchyard.action.error')
    expect(error).toMatchObject({ action: 'save', error: boom })
    expect(error!.event.type).toBe('go')
    expect(m.configuration).toEqual(['c'])
  })
})

describe('with no inspector', () => {
  it('behaves the same', async () => {
    const run = async (inspected: boolean) => {
      const trace: string[] = []
      const m = createInterpreter({
        states: {
          a: { on: { go: [{ target: 'b', guard: () => true }] } },
          b: { invoke: [{ src: () => Promise.resolve(1), onDone: { target: 'c' } }] },
          c: {},
        },
      })
      if (inspected) m.inspect(() => {})
      m.subscribe(i => void trace.push(i.configuration.join(',')))
      m.start().send({ type: 'go' }).send({ type: 'nope' })
      await flush()
      return trace
    }
    expect(await run(false)).toEqual(await run(true))
    expect(await run(false)).toEqual(['a', 'b', 'c'])
  })
})
