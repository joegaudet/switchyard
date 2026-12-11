// A machine's name for telemetry and messages: `static machineName`, which a minifier keeps.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { machineName, type InspectionEvent } from '../../src/index.js'
import { Fetch, Worker } from './machines.standard.js'

class Named extends Fetch {
  static override machineName = 'checkout.fetch'
}
class Inherits extends Named {}

afterEach(() => void vi.restoreAllMocks())

describe('machineName', () => {
  it('defaults to the class name', () => {
    expect(machineName(Fetch)).toBe('Fetch')
    expect(machineName(new Fetch())).toBe('Fetch')
  })

  it('is the declared static machineName', () => {
    expect(machineName(Named)).toBe('checkout.fetch')
    expect(machineName(new Named())).toBe('checkout.fetch')
  })

  it('is not inherited: a subclass is a different machine', () => {
    expect(machineName(Inherits)).toBe('Inherits')
  })

  it('names the machine in its messages', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const m = new Named().start()
    m.send('nope')
    expect(warn).toHaveBeenCalledWith('checkout.fetch: no transition for "nope" in idle')
    expect(() => m.restore({ configuration: ['nowhere'] })).toThrow(/^checkout\.fetch: /)
  })
})

describe('the inspect stream of a machine class', () => {
  it('names an invoke after its method', () => {
    const seen: InspectionEvent[] = []
    const m = new Worker()
    m.inspect(e => void seen.push(e))
    m.begin()
    expect(seen.find(e => e.type === '@switchyard.invoke.start')).toEqual({
      type: '@switchyard.invoke.start',
      id: 'run',
      state: 'running',
      src: 'run',
    })
    m.cancel()
    expect(seen.find(e => e.type === '@switchyard.invoke.end')).toMatchObject({
      id: 'run',
      outcome: 'cancel',
    })
  })

  it('names the guard and the event method of a transition', () => {
    const seen: InspectionEvent[] = []
    const m = new Fetch().start()
    m.inspect(e => void seen.push(e))
    m.fetch()
    const step = seen.find(e => e.type === '@xstate.microstep')
    expect(step?.type === '@xstate.microstep' && step.transitions[0]?.actions).toEqual(['fetch'])
  })
})
