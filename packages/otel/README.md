# @switchyard-ts/otel

OpenTelemetry for Switchyard machines, through `@opentelemetry/api` only. With no provider
registered, each call does nothing.

```ts
import { traceMachine, traceMachines } from '@switchyard-ts/otel'

const stop = traceMachine(machine) // one machine
const stopAll = traceMachines() // every machine that is made from now on
```

| Name                         | Kind  | Attributes                                                                                                                                                       |
| ---------------------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `switchyard.invoke`          | span  | `switchyard.machine`, `switchyard.invoke.id`, `switchyard.invoke.src`, `switchyard.state`, `switchyard.invoke.outcome` (`done`, `error`, `cancel`), `error.type` |
| `switchyard.transition`      | event | `switchyard.machine`, `switchyard.event`, `switchyard.state.source`, `switchyard.state.targets`, `switchyard.transition.guard`, `switchyard.transition.actions`  |
| `switchyard.guard.rejected`  | event | `switchyard.machine`, `switchyard.event`, `switchyard.state.source`, `switchyard.state.targets`, `switchyard.transition.guard`                                   |
| `switchyard.event.unhandled` | event | `switchyard.machine`, `switchyard.event`, `switchyard.state.active`                                                                                              |
| `switchyard.action.error`    | event | `switchyard.machine`, `switchyard.event`, `code.function.name`, `error.type`                                                                                     |

An event goes on the active span. With no active span, it is a span of zero duration.

The attributes hold names only: the machine, its states, event types, guards and actions. An
event's arguments, an actor's output, an error's message and the machine's context are never
recorded.

Give a machine a name that a minifier keeps: `static machineName = 'Fetch'`.

MIT
