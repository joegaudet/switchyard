// The decorator DSL. A Machine subclass is compiled, per instance, into the interpreter's
// plain-data config: its State enums become the state tree, its decorated methods the
// transitions and actions. Decorators work in both modes Ember apps meet: TC39 standard
// (recorded on `context.metadata`) and legacy/experimentalDecorators (recorded per prototype).
import { isFunction, isObject, isString } from '@sindresorhus/is'
import type { EnumClass } from '@real-enums/core'
import type { ChildrenOf, State } from './state.js'
import {
  createInterpreter,
  manualClock,
  type Snapshot,
  type Action,
  type Clock,
  type InspectionEvent,
  type InvokeConfig,
  type EventObject,
  type Interpreter,
  type MachineConfig,
  type StateConfig,
  type TransitionConfig,
} from './interpreter.js'

// TC39 decorator metadata, where the runtime has not shipped it yet. esbuild and TypeScript
// both read `Symbol.metadata` (esbuild falls back to this same registered symbol).
;(Symbol as { metadata?: symbol }).metadata ??= Symbol.for('Symbol.metadata')

/**
 * A guard: a getter on the machine, read through the machine (`(m: Fetch) => m.hasRetriesLeft`)
 * or named (`'hasRetriesLeft'`), or a combination of them.
 */
export type GuardRef =
  | string
  | ((machine: never) => unknown)
  | { and: GuardRef[] }
  | { or: GuardRef[] }
  | { not: GuardRef }

export const and = (...guards: GuardRef[]): GuardRef => ({ and: guards })
export const or = (...guards: GuardRef[]): GuardRef => ({ or: guards })
export const not = (guard: GuardRef): GuardRef => ({ not: guard })

/** A transition target that resumes a compound state's history: `to: history(S.Editing)`. */
export class HistoryTarget {
  constructor(readonly state: State) {}
}
export const history = (state: State) => {
  if (!state.history)
    throw new Error(`${describe(state)} has no history; declare one with { history }`)
  return new HistoryTarget(state)
}

export interface TransitionOptions {
  /** The source state(s). Omitted, every state handles the event. */
  from?: State | State[]
  /** Omitted, the transition only runs its body. */
  to?: State | HistoryTarget
  guard?: GuardRef
  /** Exit and re-enter the source even when the target is its descendant. */
  reenter?: boolean
  /** The region, when a state's enum is used by more than one `@region`. */
  in?: string
  /**
   * The event's name, when it cannot be the method's: one of Machine's own (`stop`, `send`), or
   * not an identifier (`media.ended`). Calling the method sends it.
   */
  event?: string
}

type Fn = (this: unknown, ...args: unknown[]) => unknown

export interface InvokeOptions {
  /** Defaults to the method name. */
  id?: string
  /** Registers an invoked machine in the system: `this.system.get(systemId)`. */
  systemId?: string
  /** Taken when the method's promise resolves, or its child machine finishes. */
  onDone?: State
  /** Taken when the method throws or its promise rejects. */
  onError?: State
  in?: string
}

type Decoration =
  | { kind: 'transition'; key: string; options: TransitionOptions; body: Fn }
  | { kind: 'always'; key: string; options: TransitionOptions }
  | { kind: 'entry' | 'exit'; key: string; state: State; in: string | undefined }
  | { kind: 'region'; key: string; states: EnumClass<State> }
  | { kind: 'after'; key: string; ms: number | string; options: TransitionOptions }
  | { kind: 'invoke'; key: string; state: State; invoke: InvokeOptions }

const DECORATIONS = Symbol('switchyard.decorations')
const BODY = Symbol('switchyard.body')
const EVENT = Symbol('switchyard.event')
const legacy = new WeakMap<object, Decoration[]>()

function own(holder: Record<PropertyKey, unknown>): Decoration[] {
  if (!Object.hasOwn(holder, DECORATIONS)) holder[DECORATIONS] = []
  return holder[DECORATIONS] as Decoration[]
}

function legacyList(prototype: object): Decoration[] {
  let list = legacy.get(prototype)
  if (!list) legacy.set(prototype, (list = []))
  return list
}

// Stacked decorators apply bottom-up; record them top-down, so source order is document order.
function record(list: Decoration[], d: Decoration) {
  let at = list.length
  while (at > 0 && list[at - 1]!.key === d.key && list[at - 1]!.kind === d.kind) at--
  list.splice(at, 0, d)
}

type Standard = { kind: string; name: string | symbol; metadata: object }
const isStandard = (c: unknown): c is Standard => isObject(c)

export interface MethodDecorator {
  <This, A extends unknown[], R>(
    target: (this: This, ...args: A) => R,
    context: ClassMethodDecoratorContext<This, (this: This, ...args: A) => R>,
  ): (this: This, ...args: A) => R
  (prototype: object, key: string, descriptor: PropertyDescriptor): PropertyDescriptor
}

function methodDecorator(
  make: (key: string, body: Fn) => Decoration,
  /** Replace the method with one that sends this event (`true`: the method's own name). */
  sends: boolean | string,
): MethodDecorator {
  return ((target: unknown, context: unknown, descriptor?: PropertyDescriptor) => {
    const standard = isStandard(context)
    const key = String(standard ? context.name : context)
    const fn = (standard ? target : descriptor!.value) as Fn & { [BODY]?: Fn }
    const body = fn[BODY] ?? fn
    record(
      standard
        ? own(context.metadata as Record<PropertyKey, unknown>)
        : legacyList(target as object),
      make(key, body),
    )
    if (!sends) return standard ? undefined : descriptor
    const event = sends === true ? key : sends
    const sender = Object.assign(
      function (this: Machine, ...args: unknown[]) {
        this.send(event, ...args)
      },
      { [BODY]: body, [EVENT]: event },
    )
    return standard ? sender : { ...descriptor, value: sender }
  }) as MethodDecorator
}

/** Makes the method an event: calling it sends the event, and its body runs as the action. */
export const transition = (options: TransitionOptions = {}) =>
  methodDecorator(
    (key, body) => ({ kind: 'transition', key, options, body }),
    options.event ?? true,
  )

/** An eventless transition, taken as soon as its guard holds. The method runs as its action. */
export const always = (options: TransitionOptions) =>
  methodDecorator(key => ({ kind: 'always', key, options }), false)

export const onEntry = (state: State, options: { in?: string } = {}) =>
  methodDecorator(key => ({ kind: 'entry', key, state, in: options.in }), false)

export const onExit = (state: State, options: { in?: string } = {}) =>
  methodDecorator(key => ({ kind: 'exit', key, state, in: options.in }), false)

/**
 * A delayed transition, on the machine's clock; the method runs as its action. `ms` is a number
 * of milliseconds, or the name of a getter read each time the state is entered.
 */
export const after = (ms: number | string, options: TransitionOptions) =>
  methodDecorator(key => ({ kind: 'after', key, ms, options }), false)

/**
 * Runs the method while `state` is active, passing an AbortSignal that aborts on exit. What
 * it returns decides the actor: a promise, a child Machine, a Subscribable, or a cleanup function.
 */
export const invoke = (state: State, options: InvokeOptions = {}) =>
  methodDecorator(key => ({ kind: 'invoke', key, state, invoke: options }), false)

export interface RegionDecorator {
  <This, V>(
    target: ClassAccessorDecoratorTarget<This, V>,
    context: ClassAccessorDecoratorContext<This, V>,
  ): ClassAccessorDecoratorResult<This, V>
  // Legacy: a `declare` field; Babel defines the descriptor this returns.
  (prototype: object, key: string, descriptor?: PropertyDescriptor): void
}

/** A parallel region, its states from `states`: `@region(Toggle) accessor bold!: Toggle`. */
export function region(states: EnumClass<State>): RegionDecorator {
  return ((target: unknown, context: unknown) => {
    const standard = isStandard(context)
    const key = String(standard ? context.name : context)
    const d: Decoration = { kind: 'region', key, states }
    function get(this: Machine<Record<string, State>>) {
      return this.state[key]
    }
    if (standard) {
      own(context.metadata as Record<PropertyKey, unknown>).push(d)
      return { get }
    }
    legacyList(target as object).push(d)
    const descriptor = { configurable: true, enumerable: false, get }
    // TypeScript's legacy field decorators ignore the return value; Babel's use it.
    Object.defineProperty(target, key, descriptor)
    return descriptor
  }) as RegionDecorator
}

function decorationsOf(ctor: typeof Machine): Decoration[] {
  const chain: (typeof Machine)[] = []
  for (let c = ctor; c !== Machine; c = Object.getPrototypeOf(c)) chain.unshift(c)
  return chain.flatMap(c => {
    // Own only: an undecorated subclass inherits its parent's metadata as a static.
    const meta = Object.hasOwn(c, Symbol.metadata!)
      ? (c as unknown as Record<symbol, Record<PropertyKey, unknown> | null>)[Symbol.metadata!]
      : null
    return [
      ...(meta && Object.hasOwn(meta, DECORATIONS) ? (meta[DECORATIONS] as Decoration[]) : []),
      ...(legacy.get(c.prototype) ?? []),
    ]
  })
}

// Diagrams label transitions with these names; see @switchyard-ts/graph.
const named = <F extends (...args: never[]) => unknown>(fn: F, name: string): F =>
  Object.defineProperty(fn, 'name', { value: name })

const dev =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[
    'NODE_ENV'
  ] !== 'production'
// `(m: Fetch) => m.hasRetriesLeft` is labelled `hasRetriesLeft`, as the string guard would be.
const guardLabel = (fn: (...args: never[]) => unknown) =>
  /=>\s*\w+\.(\w+)\s*$/.exec(String(fn))?.[1] ?? fn.name

const describe = (s: State) => `${s.constructor.name}.${s.value}`

interface Compiled {
  config: MachineConfig
  /** Each state value's path(s): one per region that uses its enum. */
  paths: Map<State, string[]>
  /** The root enum, or the regions' names and enums. */
  root: EnumClass<State> | [string, EnumClass<State>][]
  /** Named `@after` delays: getters read when their state is entered. */
  delays: Record<string, () => number>
  /** Each `@transition` method's event, where `event:` names it apart from the method. */
  events: Map<string, string>
}

function compile(ctor: typeof Machine, self: object | undefined): Compiled {
  const decorations = decorationsOf(ctor)
  const delays: Record<string, () => number> = {}
  const events = new Map<string, string>()
  // A decorated `stop` or `send` would replace the machine's own: `machine(owner, m)` stops a
  // machine by calling `stop()`, and every event goes through `send()`.
  const reserved = Object.getOwnPropertyNames(Machine.prototype)
  for (const d of decorations)
    if (reserved.includes(d.key))
      throw new Error(
        `${machineName(ctor)}: "${d.key}" is part of the Machine API; rename the decorated method`,
      )
  const paths = new Map<State, string[]>()
  const nodes = new Map<string, StateConfig>()

  function tree(states: EnumClass<State>, prefix: string): Record<string, StateConfig> {
    const out: Record<string, StateConfig> = {}
    for (const s of states.values as State[]) {
      const path = prefix ? `${prefix}.${s.value}` : s.value
      paths.set(s, [...(paths.get(s) ?? []), path])
      const node: StateConfig = s.final ? { type: 'final' } : {}
      if (s.children) node.states = tree(s.children, path)
      if (s.regions) {
        node.type = 'parallel'
        node.states = Object.fromEntries(
          Object.entries(s.regions).map(([k, e]) => {
            const region: StateConfig = { states: tree(e, `${path}.${k}`) }
            nodes.set(`${path}.${k}`, region)
            return [k, region]
          }),
        )
      }
      if (s.history) node.states!['$history'] = { type: 'history', history: s.history }
      nodes.set(path, node)
      out[s.value] = node
    }
    return out
  }

  const regions = decorations.filter(d => d.kind === 'region')
  let config: MachineConfig
  let root: Compiled['root']
  if (regions.length) {
    root = regions.map(r => [r.key, r.states])
    config = {
      type: 'parallel',
      states: Object.fromEntries(root.map(([k, s]) => [k, { states: tree(s, k) }])),
    }
    for (const [k] of root) nodes.set(k, config.states![k]!)
  } else {
    root = rootEnum(ctor, decorations)
    config = { states: tree(root, '') }
  }
  nodes.set('', config)

  const name = machineName(ctor)
  const pathOf = (s: State, region: string | undefined): string => {
    const all = (paths.get(s) ?? []).filter(
      p => !region || p === region || p.startsWith(`${region}.`),
    )
    if (all.length === 1) return all[0]!
    if (!all.length)
      throw new Error(
        `${name}: ${describe(s)} is not one of its states${region ? ` in region "${region}"` : ''}`,
      )
    throw new Error(
      `${name}: ${describe(s)} is in regions ${all.map(p => p.split('.')[0]).join(', ')}; name one with { in }`,
    )
  }
  const nodeAt = (path: string) => nodes.get(path)!

  const guardOf = (ref: GuardRef): ((e: EventObject) => boolean) => {
    if (isFunction(ref)) return named(() => Boolean(self && ref(self as never)), guardLabel(ref))
    if (isString(ref)) {
      if (!(ref in ctor.prototype))
        throw new Error(`${name}: guard "${ref}" is not a getter on the class`)
      return named(() => Boolean((self as Record<string, unknown> | undefined)?.[ref]), ref)
    }
    if ('and' in ref) {
      const gs = ref.and.map(guardOf)
      return named(e => gs.every(g => g(e)), gs.map(g => g.name).join(' && '))
    }
    if ('or' in ref) {
      const gs = ref.or.map(guardOf)
      return named(e => gs.some(g => g(e)), gs.map(g => g.name).join(' || '))
    }
    const g = guardOf(ref.not)
    return named(e => !g(e), `!${g.name}`)
  }

  const call = (key: string): Action =>
    named(() => void (self as unknown as Record<string, () => unknown>)?.[key]?.(), key)

  const transitionConfig = (options: TransitionOptions, action: Action): TransitionConfig => {
    const { to } = options
    const target =
      to instanceof HistoryTarget
        ? `${pathOf(to.state, options.in)}.$history`
        : to
          ? pathOf(to, options.in)
          : undefined
    return {
      ...(target ? { target } : {}),
      ...(options.guard ? { guard: guardOf(options.guard) } : {}),
      ...(options.reenter ? { reenter: true } : {}),
      actions: [action],
    }
  }

  // No `from`: every state handles it. In a parallel machine that means every state of one
  // region (`in`, or the target's); sourcing it on the root would exit and reset every region.
  const sources = (options: TransitionOptions): StateConfig[] => {
    if (options.from) return [options.from].flat().map(s => nodeAt(pathOf(s, options.in)))
    if (!Array.isArray(root)) return [config]
    const to = options.to instanceof HistoryTarget ? options.to.state : options.to
    const region = options.in ?? (to ? pathOf(to, undefined).split('.')[0] : undefined)
    return [region ? nodeAt(region) : config]
  }

  for (const d of decorations) {
    if (d.kind === 'transition') {
      const action: Action = named(event => {
        const result = d.body.apply(self, (event['args'] as unknown[]) ?? [])
        if (dev && isFunction((result as Promise<unknown>)?.then))
          console.warn(message('asyncEvent')(name, d.key))
      }, d.key)
      for (const node of sources(d.options)) {
        const on = (node.on ??= {})
        const event = d.options.event ?? d.key
        events.set(d.key, event)
        on[event] = [...[on[event] ?? []].flat(), transitionConfig(d.options, action)]
      }
    } else if (d.kind === 'always') {
      for (const node of sources(d.options))
        (node.always ??= []).push(transitionConfig(d.options, call(d.key)))
    } else if (d.kind === 'entry' || d.kind === 'exit') {
      const node = nodeAt(pathOf(d.state, d.in))
      ;(node[d.kind] ??= []).push(call(d.key))
    } else if (d.kind === 'after') {
      if (isString(d.ms)) {
        const getter = d.ms
        if (!(getter in ctor.prototype))
          throw new Error(`${name}: delay "${getter}" is not a getter on the class`)
        delays[getter] = () => Number((self as Record<string, unknown> | undefined)?.[getter])
      }
      for (const node of sources(d.options)) {
        const after = (node.after ??= {})
        after[d.ms] = [...[after[d.ms] ?? []].flat(), transitionConfig(d.options, call(d.key))]
      }
    } else if (d.kind === 'invoke') {
      const { onDone, onError, systemId, in: region } = d.invoke
      let child: Machine<unknown> | undefined
      const invocation: InvokeConfig = {
        id: d.invoke.id ?? d.key,
        src: named(({ signal }) => {
          const result = (self as Record<string, (s: AbortSignal) => unknown> | undefined)?.[
            d.key
          ]?.(signal)
          if (!(result instanceof Machine))
            return configured.track && result instanceof Promise ? configured.track(result) : result
          child = result
          return Machine[INTERNAL].adopt(self as Machine<unknown>, child, systemId, invocation.id!)
        }, d.key),
        output: () => (child as { output?: unknown } | undefined)?.output,
        ...(onDone ? { onDone: { target: pathOf(onDone, region) } } : {}),
        ...(onError ? { onError: { target: pathOf(onError, region) } } : {}),
      }
      ;(nodeAt(pathOf(d.state, region)).invoke ??= []).push(invocation)
    }
  }
  return { config, paths, root, delays, events }
}

// The root enum is the one every other referenced enum descends from.
function rootEnum(ctor: typeof Machine, decorations: Decoration[]): EnumClass<State> {
  if (ctor.states) return ctor.states
  const referenced = new Set<EnumClass<State>>()
  const add = (s: State | HistoryTarget | undefined) => {
    const state = s instanceof HistoryTarget ? s.state : s
    if (state) referenced.add(state.constructor as unknown as EnumClass<State>)
  }
  for (const d of decorations) {
    if (d.kind === 'entry' || d.kind === 'exit') add(d.state)
    else if (d.kind === 'invoke') [d.state, d.invoke.onDone, d.invoke.onError].forEach(add)
    else if ('options' in d) {
      ;[d.options.from ?? []].flat().forEach(add)
      add(d.options.to)
    }
  }
  const below = (e: EnumClass<State>): EnumClass<State>[] =>
    (e.values as State[]).flatMap(s =>
      [...(s.children ? [s.children] : []), ...Object.values(s.regions ?? {})].flatMap(c => [
        c,
        ...below(c),
      ]),
    )
  const roots = [...referenced].filter(
    e => ![...referenced].some(o => o !== e && below(o).includes(e)),
  )
  if (roots.length === 1) return roots[0]!
  throw new Error(
    `${ctor.name}: ${roots.length ? `states come from unrelated enums (${roots.map(r => (r as unknown as { name: string }).name).join(', ')})` : 'has no states'}; declare static states = YourStates`,
  )
}

/**
 * A statechart, written as a class: `class Fetch extends Machine<FetchState>`. Decorated
 * methods are its events; `@tracked` (or plain) fields are its context. It starts on first use.
 */
/**
 * Every state a `Machine<S>` has: the root enum (or each region's), and their children's at any
 * depth. Any state when `S` is unknown.
 */
export type StatesOf<S> = unknown extends S
  ? State
  : S extends State
    ? S | StatesOf<ChildrenOf<S>>
    : S extends object
      ? StatesOf<S[keyof S]>
      : never

/** A method of the machine, naming the event `emit` delivers and `on` listens for. */
export type EmittedBy = (...args: never[]) => unknown

/** `m.can(State, { via })` and `m.can.event`; see {@link Machine.can}. */
export type Can<S = unknown> = CanEnter<S> & { readonly [event: string]: boolean }

/**
 * `m.can(FetchState.Loading, { via })`: whether an event would enter the state now.
 * Taken from a method so the parameter stays bivariant: a Machine<FetchState> is a Machine<unknown>.
 */
export type CanEnter<S> = {
  can(state: StatesOf<S>, options?: { via?: (...args: never[]) => unknown }): boolean
}['can']

export interface Configuration {
  /** Lets a framework track machine reads (state, matches, can, status) and re-render on change. */
  reactivity?: { consume(machine: object): void; dirty(machine: object): void } | undefined
  /** The clock for machines without a `static clock`. */
  clock?: Clock | undefined
  /** Sees every `@invoke` promise; Ember wraps it in a test waiter. Returns the promise to await. */
  track?: (<T>(promise: Promise<T>) => Promise<T>) | undefined
  /** Replaces the English text of development warnings and the `strict` error, per message. */
  messages?: Partial<Messages> | undefined
  /**
   * Sees every machine one time, when its interpreter is made and before it starts.
   * `@switchyard-ts/otel` attaches its tracing here.
   */
  observe?: ((machine: Machine<unknown>) => void) | undefined
}

/** The library's own messages. Each takes the machine class name first. */
export interface Messages {
  unhandled(machine: string, event: string, state: string): string
  asyncEvent(machine: string, event: string): string
  noActor(machine: string, id: string, event: string): string
  noParent(machine: string, event: string): string
}

const english: Messages = {
  unhandled: (machine, event, state) => `${machine}: no transition for "${event}" in ${state}`,
  asyncEvent: (machine, event) =>
    `${machine}: event "${event}" returned a promise; run async work in @invoke or @onEntry`,
  noActor: (machine, id, event) => `${machine}: no actor "${id}" for "${event}"`,
  noParent: (machine, event) => `${machine}: sendParent("${event}") with no parent`,
}

const message = <K extends keyof Messages>(key: K): Messages[K] =>
  configured.messages?.[key] ?? english[key]

const configured: Configuration = {}

/** Process-wide adapter hooks. `@switchyard-ts/ember` calls this on import. */
export function configure(options: Configuration): void {
  Object.assign(configured, options)
}

/** A machine snapshot: the interpreter's, plus the `static persist` fields. JSON-safe if they are. */
export interface MachineSnapshot extends Snapshot {
  context?: Record<string, unknown>
}

/** The Standard Schema interface (https://standardschema.dev), as `Machine.schema()` returns it. */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    validate(
      value: unknown,
    ): { readonly value: Output } | { readonly issues: readonly { readonly message: string }[] }
    readonly types?: { readonly input: Input; readonly output: Output }
  }
}

// Restores into a throwaway interpreter with no machine behind it: actions and invokes are
// no-ops there, and its timers are on a clock that never runs.
function checkSnapshot(ctor: typeof Machine, value: unknown): string | undefined {
  const config = (value as Snapshot | null)?.configuration
  if (!Array.isArray(config) || !config.every(isString))
    return 'A snapshot is an object with a configuration: string[]'
  const compiled = compile(ctor, undefined)
  // With no machine, a named delay has no getter to read; the probe's timers never fire anyway.
  const zero = Object.fromEntries(Object.keys(compiled.delays).map(k => [k, () => 0]))
  const probe = createInterpreter(compiled.config, { clock: manualClock(), delays: zero })
  try {
    probe.restore(value as Snapshot)
  } catch (error) {
    return (error as Error).message
  } finally {
    probe.stop()
  }
  return undefined
}

/**
 * Keeps a machine's state in a string property, as active state paths separated by spaces
 * (`'loading.retrying'`). `mirror` (the default) restores from `target[key]` once, then writes
 * every transition back: a record attribute. `accessor` makes `target[key]` a getter/setter over
 * the machine: a query param. Writing restores the machine without running actions, and
 * resets its history. Returns a function that unbinds.
 */
export function bindField(
  machine: Machine<unknown>,
  target: object,
  key: string,
  { mode = 'mirror' }: { mode?: 'mirror' | 'accessor' } = {},
): () => void {
  const t = target as Record<string, unknown>
  const read = () => machine.snapshot().configuration.join(' ')
  const write = (value: unknown) => {
    if (isString(value) && value) machine.restore({ configuration: value.split(' ') })
  }
  if (mode === 'accessor') {
    Object.defineProperty(target, key, {
      configurable: true,
      enumerable: true,
      get: read,
      set: write,
    })
    return () => void delete t[key]
  }
  write(t[key])
  return machine.subscribe(() => {
    const value = read()
    if (t[key] !== value) t[key] = value
  })
}

const defaultClock: Clock = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: handle => globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>),
}

/**
 * Resolves with the machine once `predicate` holds (checked now, then after every change).
 * With `timeout`, rejects if it has not held by then, on `clock` (default: the configured one).
 */
export function waitFor<M extends Machine<unknown>>(
  machine: M,
  predicate: (machine: M) => boolean,
  { timeout, clock }: { timeout?: number; clock?: Clock } = {},
): Promise<M> {
  const timers = clock ?? configured.clock ?? defaultClock
  return new Promise((resolve, reject) => {
    let settled = false
    let handle: unknown
    // subscribe() can call back at once (it starts the machine), before it has returned `off`.
    let off: () => void = () => {}
    const settle = (fn: () => void) => {
      if (settled) return
      settled = true
      off()
      if (handle !== undefined) timers.clearTimeout(handle)
      fn()
    }
    const check = () => predicate(machine) && settle(() => resolve(machine))
    const unsubscribe = machine.subscribe(() => void check())
    off = unsubscribe
    if (settled) unsubscribe()
    check()
    if (!settled && timeout !== undefined)
      handle = timers.setTimeout(
        () =>
          settle(() =>
            reject(new Error(`${machineName(machine)}: waitFor timed out after ${timeout}ms`)),
          ),
        timeout,
      )
  })
}

/** Resolves with the machine's `output` getter once it reaches a top-level final state. */
export async function toPromise<M extends Machine<unknown>>(machine: M): Promise<unknown> {
  await waitFor(machine, m => m.status === 'done')
  return (machine as { output?: unknown }).output
}

const INTERNAL = Symbol('switchyard.internal')

/**
 * A machine's name, for telemetry and for the library's messages: the class's own
 * `static machineName`, or the class name. Takes the class or an instance.
 */
export function machineName(
  machine: Machine<unknown> | (abstract new (...args: never[]) => Machine<unknown>),
): string {
  const ctor = (isFunction(machine) ? machine : machine.constructor) as typeof Machine
  return (Object.hasOwn(ctor, 'machineName') && ctor.machineName) || ctor.name
}

export abstract class Machine<S = State> {
  /**
   * A name that a minifier keeps, where it renames the class: `static machineName = 'Fetch'`.
   * Telemetry and the library's messages use it. A subclass does not inherit it.
   */
  static machineName?: string
  /** Throw on an event the current state does not handle, instead of warning. */
  static strict = false
  /** The root state enum, when it cannot be inferred from the decorators. */
  static states?: EnumClass<State>
  /** Timers for `@after`. Tests assign `manualClock()`; it is inherited by subclasses. */
  static clock?: Clock
  /** Context fields `snapshot()` captures and `restore()` sets back. */
  static persist?: string[]

  #interpreter?: Interpreter
  #compiled?: Compiled
  #parent?: Machine<unknown>
  #system = new Map<string, Machine<unknown>>()
  #spawned = new Map<string, Machine<unknown>>()
  #invoked = new Map<string, Machine<unknown>>()
  // Subscribers, for changes that are not transitions (a spawn).
  #listenersOf = new Set<() => void>()
  #listeners = new Map<string, Set<(event: { type: string }) => void>>()

  // Module-internal: lets compile() link an invoked child, which needs the private fields.
  static [INTERNAL] = {
    adopt(
      parent: Machine<unknown>,
      child: Machine<unknown>,
      systemId: string | undefined,
      invokedAs?: string,
    ) {
      if (invokedAs) parent.#invoked.set(invokedAs, child)
      child.#parent = parent
      child.#system = parent.#system
      if (systemId) parent.#system.set(systemId, child)
      return child.#create()
    },
  }

  static toConfig(): MachineConfig {
    return compile(this, undefined).config
  }

  /** A Standard Schema that accepts snapshots this class can restore. */
  static schema(): StandardSchemaV1<unknown, MachineSnapshot> {
    return {
      '~standard': {
        version: 1,
        vendor: 'switchyard',
        validate: value => {
          const message = checkSnapshot(this, value)
          return message ? { issues: [{ message }] } : { value: value as MachineSnapshot }
        },
      },
    }
  }

  snapshot(): MachineSnapshot {
    const i = this.#i
    configured.reactivity?.consume(this)
    const { persist } = this.constructor as typeof Machine
    const snapshot: MachineSnapshot = i.snapshot()
    if (persist)
      snapshot.context = Object.fromEntries(
        persist.map(k => [k, (this as unknown as Record<string, unknown>)[k]]),
      )
    return snapshot
  }

  /** Puts the machine in `snapshot`'s state without running actions. Throws if it does not fit. */
  restore(snapshot: MachineSnapshot): this {
    const ctor = this.constructor as typeof Machine
    const message = checkSnapshot(ctor, snapshot)
    if (message) throw new Error(`${machineName(ctor)}: ${message}`)
    for (const k of ctor.persist ?? [])
      if (snapshot.context && k in snapshot.context)
        (this as unknown as Record<string, unknown>)[k] = snapshot.context[k]
    this.#create().restore(snapshot)
    return this
  }

  get #i(): Interpreter {
    const i = this.#create()
    if (i.status === 'idle') i.start()
    return i
  }

  #create(): Interpreter {
    if (!this.#interpreter) {
      const ctor = this.constructor as typeof Machine
      this.#compiled = compile(ctor, this)
      const name = machineName(ctor)
      this.#interpreter = createInterpreter(this.#compiled.config, {
        name,
        ...((ctor.clock ?? configured.clock) ? { clock: (ctor.clock ?? configured.clock)! } : {}),
        delays: this.#compiled.delays,
        onUnhandled: event => {
          const text = message('unhandled')(name, event.type, this.#describeState())
          if (ctor.strict) throw new Error(text)
          if (dev) console.warn(text)
        },
      })
      this.#interpreter.subscribe(() => configured.reactivity?.dirty(this))
      configured.observe?.(this as Machine<unknown>)
    }
    return this.#interpreter
  }

  #describeState() {
    return this.#i.configuration.join(', ') || '(no state)'
  }

  /** The current state: the root enum's value, or `{ region: value }` for parallel regions. */
  get state(): S {
    // Start first: starting dirties, and dirtying after the read would be a render error.
    const i = this.#i
    configured.reactivity?.consume(this)
    const { root, paths } = this.#compiled!
    const active = (states: EnumClass<State>, region?: string) =>
      (states.values as State[]).find(s =>
        paths.get(s)!.some(p => (!region || p.startsWith(`${region}.`)) && i.matches(p)),
      )
    if (!Array.isArray(root)) return active(root) as S
    return Object.fromEntries(root.map(([k, states]) => [k, active(states, k)])) as S
  }

  get status() {
    configured.reactivity?.consume(this)
    return this.#interpreter?.status ?? 'idle'
  }

  matches(state: StatesOf<S>): boolean {
    const i = this.#i
    configured.reactivity?.consume(this)
    return (this.#compiled!.paths.get(state) ?? []).some(p => i.matches(p))
  }

  /**
   * `m.can(FetchState.Loading)`: whether some event would now take the machine into the state;
   * `{ via: m.retry }` asks about that event alone. `m.can.fetch`: whether calling `fetch()` now
   * would take a transition.
   */
  get can(): Can<S> {
    const i = this.#i
    const { events, paths } = this.#compiled!
    const name = machineName(this)
    configured.reactivity?.consume(this)
    const reach: CanEnter<S> = (state, options = {}) => {
      // Only a State type-checks as StatesOf<S>; TypeScript can't see that through a generic S.
      const targets = paths.get(state as State)
      if (!targets) throw new Error(`${name}: ${describe(state)} is not one of its states`)
      const { via } = options
      const viaEvent = via && (via as { [EVENT]?: string })[EVENT]
      if (via && !viaEvent) throw new Error(`${name}: ${via.name} is not an event method`)
      const types = viaEvent ? [viaEvent] : new Set(events.values())
      return [...types].some(type => targets.some(to => i.can({ type, args: [] }, to)))
    }
    return new Proxy(reach, {
      get: (_t, key) => isString(key) && i.can({ type: events.get(key) ?? key, args: [] }),
    }) as Can<S>
  }

  send(event: string, ...args: unknown[]): void {
    this.#i.send({ type: event, args })
  }

  start(): this {
    void this.#i
    return this
  }

  stop(): this {
    for (const child of this.#spawned.values()) child.stop()
    this.#spawned.clear()
    this.#interpreter?.stop()
    return this
  }

  /** Starts `child` as an actor of this machine, stopped when this one stops. */
  spawn<M extends Machine<unknown>>(child: M, options: { id: string; systemId?: string }): M {
    // StatesOf<S> is a conditional type, which TypeScript measures as invariant in S.
    Machine[INTERNAL].adopt(this as Machine<unknown>, child, options.systemId)
    this.#spawned.set(options.id, child)
    child.start()
    // No transition happened, but `actors` changed: tell whoever is watching.
    configured.reactivity?.dirty(this)
    for (const listener of [...this.#listenersOf]) listener()
    return child
  }

  /** Running child machines, invoked then spawned, by id. Diagrams draw the actor tree from it. */
  get actors(): Map<string, Machine<unknown>> {
    void this.#i
    configured.reactivity?.consume(this)
    const running = [...this.#invoked, ...this.#spawned].filter(([, m]) => m.status === 'active')
    return new Map(running)
  }

  /** Sends an event to a spawned or invoked actor by id. */
  sendTo(id: string, event: string, ...args: unknown[]): void {
    const spawned = this.#spawned.get(id)
    if (spawned) return spawned.send(event, ...args)
    if (!this.#i.sendTo(id, { type: event, args }) && dev)
      console.warn(message('noActor')(machineName(this), id, event))
  }

  /** Sends an event to the machine that spawned or invoked this one. */
  sendParent(event: string, ...args: unknown[]): void {
    if (this.#parent) this.#parent.send(event, ...args)
    else if (dev) console.warn(message('noParent')(machineName(this), event))
  }

  /** Actors registered by systemId anywhere in this machine's tree. */
  get system(): { get(systemId: string): Machine<unknown> | undefined } {
    return this.#system
  }

  /**
   * Delivers `{ type, ...payload }` to `on(type)` listeners outside the machine. `type` is a method
   * of the machine, `this.emit(this.factClosed)`, named `factClosed`; or that name as a string.
   */
  emit(type: string | EmittedBy, payload: Record<string, unknown> = {}): void {
    const name = this.#emitted(type)
    for (const listener of [...(this.#listeners.get(name) ?? [])])
      listener({ type: name, ...payload })
  }

  /** `m.on(m.factClosed, fn)`: listens for what `this.emit(this.factClosed)` delivers. */
  on(
    type: string | EmittedBy,
    listener: (event: { type: string; [key: string]: unknown }) => void,
  ): () => void {
    const name = this.#emitted(type)
    const set = this.#listeners.get(name) ?? new Set()
    this.#listeners.set(name, set.add(listener as (event: { type: string }) => void))
    return () => void set.delete(listener as (event: { type: string }) => void)
  }

  // The key the method is stored under, found by identity, so minified function names don't matter.
  #emitted(type: string | EmittedBy): string {
    if (isString(type)) return type
    for (
      let o: object | null = Object.getPrototypeOf(this);
      o && o !== Object.prototype;
      o = Object.getPrototypeOf(o)
    )
      for (const key of Object.getOwnPropertyNames(o))
        if (Object.getOwnPropertyDescriptor(o, key)?.value === type) return key
    throw new Error(`${type.name || 'That function'} is not a method of ${machineName(this)}`)
  }

  /** Streams the interpreter's events, microsteps and snapshots. Does not start the machine. */
  inspect(listener: (event: InspectionEvent) => void): () => void {
    return this.#create().inspect(listener)
  }

  /** Called after every event that took a transition, and once on start. */
  subscribe(listener: (machine: this) => void): () => void {
    const notify = () => listener(this)
    const off = this.#create().subscribe(notify)
    this.#listenersOf.add(notify)
    void this.#i
    return () => {
      off()
      this.#listenersOf.delete(notify)
    }
  }
}
