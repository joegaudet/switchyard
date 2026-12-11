---
'@switchyard-ts/core': minor
'@switchyard-ts/otel': minor
---

Telemetry hooks, and the new package `@switchyard-ts/otel`.

- core: `static machineName` gives a machine a name that a minifier keeps. `machineName()` reads
  it, and the library's messages use it. The default is the class name, as before.
- core: `inspect()` also streams `@switchyard.invoke.start` and `@switchyard.invoke.end` (done,
  error or cancel), `@switchyard.guard` (the guard name, and whether it passed),
  `@switchyard.unhandled` and `@switchyard.action.error`. A microstep names the guard and the
  actions of each transition. A machine that nothing inspects does none of this work.
- core: `configure({ observe })` sees every machine when its interpreter is made.
- otel: `traceMachine(machine)` and `traceMachines()` make OpenTelemetry spans and events from
  that stream, through `@opentelemetry/api` only. They record names, never payloads or context.
