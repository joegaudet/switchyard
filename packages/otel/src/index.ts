// Traces a machine through the OpenTelemetry API: a span for each invoked actor, and an event
// for each transition, guard rejection, unhandled event and action error. It reads the machine's
// inspect() stream, and only names from it: an event's payload never leaves the machine.
import {
  context,
  SpanStatusCode,
  trace,
  type Attributes,
  type Context,
  type Span,
} from '@opentelemetry/api'
import {
  configure,
  Machine,
  machineName,
  type InspectionEvent,
  type Interpreter,
} from '@switchyard-ts/core'

/** The name of the tracer that makes every span of this package. */
export const TRACER_NAME = '@switchyard-ts/otel'

/** Options of {@link traceMachine}. */
export interface TraceOptions {
  /**
   * The value of `switchyard.machine`. The default is the machine's `static machineName`, then
   * its class name; for an interpreter, its `name` option.
   */
  name?: string
}

/**
 * Traces one machine (or one interpreter) from now on. Returns a function that stops it.
 * With no OpenTelemetry provider registered, each call into the API does nothing.
 */
export function traceMachine(
  machine: Machine<unknown> | Interpreter,
  options: TraceOptions = {},
): () => void {
  return attach(machine, options.name, () => true)
}

/**
 * Traces every machine that is made from now on, child machines included. A machine that
 * already has its interpreter is not traced: use {@link traceMachine} for it. Returns a function
 * that stops the tracing. It takes the `observe` hook of core's `configure()`.
 */
export function traceMachines(): () => void {
  let on = true
  configure({ observe: machine => void attach(machine, undefined, () => on) })
  return () => {
    on = false
    configure({ observe: undefined })
  }
}

const errorType = (error: unknown) => (error instanceof Error && error.name) || '_OTHER'

function attach(
  machine: Machine<unknown> | Interpreter,
  given: string | undefined,
  on: () => boolean,
): () => void {
  const name = given ?? (machine instanceof Machine ? machineName(machine) : machine.name)
  const tracer = trace.getTracer(TRACER_NAME)
  const base: Attributes = name ? { 'switchyard.machine': name } : {}
  // Running actors, by invoke id.
  const invokes = new Map<string, Span>()
  // Ended actors, by the done or error event that each one sends to the machine.
  const completed = new Map<string, Span>()
  // The actor whose done or error event the machine handles now.
  let cause: Span | undefined

  // An event on the active span. With no span to hold it, a span of zero duration: a child of
  // the actor that caused the step, else of the active context.
  const emit = (event: string, attributes: Attributes) => {
    const active = trace.getSpan(context.active())
    if (active?.isRecording()) return void active.addEvent(event, { ...base, ...attributes })
    const parent: Context | undefined = cause && trace.setSpan(context.active(), cause)
    tracer.startSpan(event, { attributes: { ...base, ...attributes } }, parent).end()
  }

  const listen = (e: InspectionEvent) => {
    if (!on()) return off()
    switch (e.type) {
      case '@xstate.event':
        cause = completed.get(e.event.type)
        completed.delete(e.event.type)
        break
      case '@xstate.microstep':
        for (const t of e.transitions)
          emit('switchyard.transition', {
            'switchyard.event': e.event.type,
            'switchyard.state.source': t.source || '(root)',
            'switchyard.state.targets': t.targets,
            ...(t.guard ? { 'switchyard.transition.guard': t.guard } : {}),
            ...(t.actions ? { 'switchyard.transition.actions': t.actions } : {}),
          })
        break
      case '@switchyard.guard':
        // The guard of an eventless transition runs after each event: a rejection is no news.
        if (e.passed || e.always) break
        emit('switchyard.guard.rejected', {
          'switchyard.event': e.event.type,
          'switchyard.state.source': e.source || '(root)',
          'switchyard.state.targets': e.targets,
          ...(e.guard ? { 'switchyard.transition.guard': e.guard } : {}),
        })
        break
      case '@switchyard.unhandled':
        // The machine's own events (an actor's done event with no onDone) are not the user's.
        if (e.event.type.startsWith('xstate.')) break
        emit('switchyard.event.unhandled', {
          'switchyard.event': e.event.type,
          'switchyard.state.active': e.configuration,
        })
        break
      case '@switchyard.action.error':
        emit('switchyard.action.error', {
          'switchyard.event': e.event.type,
          ...(e.action ? { 'code.function.name': e.action } : {}),
          'error.type': errorType(e.error),
        })
        break
      case '@switchyard.invoke.start':
        completed.delete(`xstate.done.actor.${e.id}`)
        completed.delete(`xstate.error.actor.${e.id}`)
        invokes.set(
          e.id,
          tracer.startSpan('switchyard.invoke', {
            attributes: {
              ...base,
              'switchyard.invoke.id': e.id,
              ...(e.src ? { 'switchyard.invoke.src': e.src } : {}),
              'switchyard.state': e.state || '(root)',
            },
          }),
        )
        break
      case '@switchyard.invoke.end': {
        // No span: the actor started before the tracing did.
        const span = invokes.get(e.id)
        if (!span) break
        invokes.delete(e.id)
        span.setAttribute('switchyard.invoke.outcome', e.outcome)
        if (e.outcome === 'error') {
          span.setAttribute('error.type', errorType(e.error))
          span.setStatus({ code: SpanStatusCode.ERROR })
        }
        span.end()
        if (e.outcome !== 'cancel') completed.set(`xstate.${e.outcome}.actor.${e.id}`, span)
        break
      }
    }
  }
  const off = machine.inspect(listen)
  return off
}
