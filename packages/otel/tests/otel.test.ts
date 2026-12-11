import { context, SpanStatusCode, trace } from '@opentelemetry/api'
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks'
import {
  BasicTracerProvider,
  InMemorySpanExporter,
  SimpleSpanProcessor,
} from '@opentelemetry/sdk-trace-base'
import {
  configure,
  createInterpreter,
  invoke,
  Machine,
  manualClock,
  State,
  transition,
  type MachineConfig,
} from '@switchyard-ts/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TRACER_NAME, traceMachine, traceMachines } from '../src/index.js'

const flush = () => new Promise(resolve => setTimeout(resolve, 0))

class Job extends State {
  declare private readonly brand: never
  static Idle = Job.of('idle')
  static Running = Job.of('running')
  static Done = Job.of('done')
  static Failed = Job.of('failed')
}

class Worker extends Machine<Job> {
  static override machineName = 'jobs.worker'
  static override clock = manualClock()
  secret = 'context value'
  settle?: { resolve(v: string): void; reject(e: Error): void }

  get allowed() {
    return this.secret !== 'locked'
  }

  @transition({ from: Job.Idle, to: Job.Running, guard: 'allowed' })
  begin(_payload?: string) {}

  @transition({ from: Job.Running, to: Job.Idle })
  cancel() {}

  @transition({ from: Job.Done, to: Job.Idle })
  again() {
    throw new RangeError('message with user text')
  }

  @invoke(Job.Running, { onDone: Job.Done, onError: Job.Failed })
  run() {
    return new Promise<string>((resolve, reject) => (this.settle = { resolve, reject }))
  }
}

class Plain extends Machine<Job> {
  @transition({ from: Job.Idle, to: Job.Running })
  begin() {}
}

const exporter = new InMemorySpanExporter()

function register() {
  const provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] })
  trace.setGlobalTracerProvider(provider)
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable())
  return provider.getTracer('test')
}

const spans = () => exporter.getFinishedSpans()
const named = (name: string) => spans().filter(s => s.name === name)

afterEach(() => {
  trace.disable()
  context.disable()
  exporter.reset()
  configure({ observe: undefined })
  vi.restoreAllMocks()
})

describe('an invoked actor', () => {
  it('is one span from start to done', async () => {
    register()
    const m = new Worker()
    traceMachine(m)
    m.begin()
    expect(named('switchyard.invoke')).toEqual([])
    m.settle!.resolve('output value')
    await flush()
    const [span] = named('switchyard.invoke')
    expect(span!.instrumentationScope.name).toBe(TRACER_NAME)
    expect(span!.attributes).toEqual({
      'switchyard.machine': 'jobs.worker',
      'switchyard.invoke.id': 'run',
      'switchyard.invoke.src': 'run',
      'switchyard.state': 'running',
      'switchyard.invoke.outcome': 'done',
    })
    expect(span!.status.code).toBe(SpanStatusCode.UNSET)
    expect(m.state).toBe(Job.Done)
  })

  it('ends as an error, with the error type and no message', async () => {
    register()
    const m = new Worker()
    traceMachine(m)
    m.begin()
    m.settle!.reject(new TypeError('message with user text'))
    await flush()
    const [span] = named('switchyard.invoke')
    expect(span!.attributes).toMatchObject({
      'switchyard.invoke.outcome': 'error',
      'error.type': 'TypeError',
    })
    expect(span!.status).toEqual({ code: SpanStatusCode.ERROR })
    expect(span!.events).toEqual([])
  })

  it('ends as a cancel when its state exits', () => {
    register()
    const m = new Worker()
    traceMachine(m)
    m.begin()
    m.cancel()
    const [span] = named('switchyard.invoke')
    expect(span!.attributes['switchyard.invoke.outcome']).toBe('cancel')
    expect(span!.status.code).toBe(SpanStatusCode.UNSET)
  })

  it('is a child of the span that was active at its start', () => {
    const tracer = register()
    const m = new Worker()
    traceMachine(m)
    const click = tracer.startSpan('click')
    context.with(trace.setSpan(context.active(), click), () => m.begin())
    click.end()
    m.cancel()
    const [span] = named('switchyard.invoke')
    expect(span!.parentSpanContext?.spanId).toBe(click.spanContext().spanId)
  })
})

describe('a transition', () => {
  it('is an event on the active span', () => {
    const tracer = register()
    const m = new Worker().start()
    traceMachine(m)
    tracer.startActiveSpan('click', span => {
      m.begin('payload value')
      span.end()
    })
    const [click] = named('click')
    expect(click!.events.map(e => [e.name, e.attributes])).toEqual([
      [
        'switchyard.transition',
        {
          'switchyard.machine': 'jobs.worker',
          'switchyard.event': 'begin',
          'switchyard.state.source': 'idle',
          'switchyard.state.targets': ['running'],
          'switchyard.transition.guard': 'allowed',
          'switchyard.transition.actions': ['begin'],
        },
      ],
    ])
    expect(named('switchyard.transition')).toEqual([])
  })

  it('is a span of zero duration when no span is active', () => {
    register()
    const m = new Worker().start()
    traceMachine(m)
    m.begin()
    const [span] = named('switchyard.transition')
    expect(span!.attributes).toMatchObject({
      'switchyard.machine': 'jobs.worker',
      'switchyard.event': 'begin',
      'switchyard.state.source': 'idle',
      'switchyard.state.targets': ['running'],
    })
    expect(span!.parentSpanContext).toBeUndefined()
  })

  it('that an actor causes is a child of the span of that actor', async () => {
    register()
    const m = new Worker()
    traceMachine(m)
    m.begin()
    m.settle!.resolve('x')
    await flush()
    const [invoked] = named('switchyard.invoke')
    const done = named('switchyard.transition').find(
      s => s.attributes['switchyard.event'] === 'xstate.done.actor.run',
    )
    expect(done!.attributes['switchyard.state.targets']).toEqual(['done'])
    expect(done!.parentSpanContext?.spanId).toBe(invoked!.spanContext().spanId)
    expect(done!.spanContext().traceId).toBe(invoked!.spanContext().traceId)
  })
})

describe('what goes wrong', () => {
  it('records a guard rejection', () => {
    register()
    const m = new Worker().start()
    traceMachine(m)
    m.secret = 'locked'
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    m.begin()
    expect(named('switchyard.guard.rejected').map(s => s.attributes)).toEqual([
      {
        'switchyard.machine': 'jobs.worker',
        'switchyard.event': 'begin',
        'switchyard.state.source': 'idle',
        'switchyard.state.targets': ['running'],
        'switchyard.transition.guard': 'allowed',
      },
    ])
    expect(named('switchyard.transition')).toEqual([])
  })

  it('does not record the guard of an eventless transition, which runs after each event', () => {
    register()
    const m = createInterpreter(
      {
        states: {
          a: { always: [{ target: 'b', guard: () => false }], on: { go: {} } },
          b: {},
        },
      },
      { name: 'plain' },
    )
    traceMachine(m)
    m.start().send({ type: 'go' })
    expect(named('switchyard.guard.rejected')).toEqual([])
  })

  it('records an unhandled event with the active states', () => {
    register()
    const m = new Worker().start()
    traceMachine(m)
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    m.cancel()
    expect(named('switchyard.event.unhandled').map(s => s.attributes)).toEqual([
      {
        'switchyard.machine': 'jobs.worker',
        'switchyard.event': 'cancel',
        'switchyard.state.active': ['idle'],
      },
    ])
  })

  it('does not record an unhandled event of the machine itself', async () => {
    register()
    const m = createInterpreter({
      states: { a: { invoke: [{ id: 'x', src: () => Promise.resolve(1) }] } },
    })
    traceMachine(m)
    m.start()
    await flush()
    expect(named('switchyard.invoke')).toHaveLength(1)
    expect(named('switchyard.event.unhandled')).toEqual([])
  })

  it('records an action error with the action name and the error type', async () => {
    register()
    const m = new Worker()
    traceMachine(m)
    m.begin()
    m.settle!.resolve('x')
    await flush()
    exporter.reset()
    m.again()
    expect(named('switchyard.action.error').map(s => s.attributes)).toEqual([
      {
        'switchyard.machine': 'jobs.worker',
        'switchyard.event': 'again',
        'code.function.name': 'again',
        'error.type': 'RangeError',
      },
    ])
  })
})

describe('privacy', () => {
  it('records no payload, output, error message or context value', async () => {
    const tracer = register()
    const m = new Worker()
    traceMachine(m)
    await tracer.startActiveSpan('click', async span => {
      m.begin('payload value')
      m.send('unknown', 'payload value')
      m.settle!.resolve('output value')
      await flush()
      m.again()
      m.begin('payload value')
      m.settle!.reject(new Error('message with user text'))
      await flush()
      span.end()
    })
    const recorded = JSON.stringify(
      spans().map(s => [s.name, s.attributes, s.status, s.events.map(e => [e.name, e.attributes])]),
    )
    expect(recorded).toContain('switchyard.transition')
    expect(recorded).not.toMatch(/payload value|output value|user text|context value/)
  })
})

describe('the machine name', () => {
  it('is the class name by default, and the name option wins', () => {
    register()
    const a = new Plain().start()
    traceMachine(a)
    a.begin()
    const b = new Plain().start()
    traceMachine(b, { name: 'renamed' })
    b.begin()
    expect(named('switchyard.transition').map(s => s.attributes['switchyard.machine'])).toEqual([
      'Plain',
      'renamed',
    ])
  })

  it('is the name option of an interpreter, and absent without one', () => {
    register()
    const config: MachineConfig = { states: { a: { on: { go: { target: 'b' } } }, b: {} } }
    for (const options of [{ name: 'plain' }, {}]) {
      const m = createInterpreter(config, options).start()
      traceMachine(m)
      m.send({ type: 'go' })
    }
    expect(named('switchyard.transition').map(s => s.attributes['switchyard.machine'])).toEqual([
      'plain',
      undefined,
    ])
  })
})

describe('traceMachine', () => {
  it('returns a function that stops the tracing', () => {
    register()
    const m = new Worker().start()
    const stop = traceMachine(m)
    stop()
    m.begin()
    m.cancel()
    expect(spans()).toEqual([])
  })

  it('changes nothing and throws nothing with no provider', async () => {
    const run = async (traced: boolean) => {
      const m = new Worker()
      const states: Job[] = []
      if (traced) traceMachine(m)
      m.subscribe(() => void states.push(m.state))
      m.begin()
      m.send('unknown')
      m.settle!.resolve('x')
      await flush()
      m.again()
      return states
    }
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await run(true)).toEqual(await run(false))
    expect(await run(true)).toEqual([Job.Idle, Job.Running, Job.Done, Job.Idle])
    expect(spans()).toEqual([])
  })
})

describe('traceMachines', () => {
  it('traces every machine that is made after the call, until it stops', () => {
    register()
    const before = new Plain().start()
    const stop = traceMachines()
    const during = new Worker()
    during.begin()
    before.begin()
    expect(named('switchyard.transition').map(s => s.attributes['switchyard.machine'])).toEqual([
      'jobs.worker',
    ])
    stop()
    during.cancel()
    new Plain().begin()
    expect(named('switchyard.transition')).toHaveLength(1)
  })
})
