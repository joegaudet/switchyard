# switchyard

<img src="docs/logo.svg" width="64" height="64" alt="" align="right" />

Statecharts for Ember, written as classes. States are [real-enums](https://joegaudet.com/real-enums/),
transitions are decorated methods, and context is `@tracked` fields. You get the full xstate v5
feature set (hierarchy, parallel regions, history, guards, delays, invoked and spawned actors)
on SCXML semantics, without config objects or hooks.

```ts
class Fetch extends Machine<FetchState> {
  @tracked data?: User

  @transition({ from: FetchState.Idle, to: FetchState.Loading })
  fetch() {}

  @transition({ from: FetchState.Loading, to: FetchState.Done })
  resolve(data: User) {
    this.data = data
  }
}
```

> **Status: 0.x, ahead of 1.0.** Every phase of
> [the plan](https://joegaudet.com/switchyard/docs/prd/2026-11-21-switchyard-plan/index.html) is
> built and tested. [PARITY.md](PARITY.md) maps xstate v5's features to Switchyard's, with
> the tests that prove each one. Nothing is published to npm yet; see "Releasing" in
> CONTRIBUTING.

Site and guide, with a live example on every page: **https://joegaudet.com/switchyard/**

| Package                                                          | For                                                               |
| ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| [`@switchyard-ts/core`](packages/core)                           | Machines, decorators, the interpreter, snapshots                  |
| [`@switchyard-ts/ember`](packages/ember)                         | Tracking, lifetimes, helpers, test waiters, announcer, debug view |
| [`@switchyard-ts/ember-concurrency`](packages/ember-concurrency) | Run ember-concurrency tasks from `@invoke`                        |
| [`@switchyard-ts/graph`](packages/graph)                         | Mermaid, DOT, SVG, interface and actor views, live viewer         |
| [`@switchyard-ts/test`](packages/test)                           | Model paths, coverage, matchers, a manual clock                   |
| [`@switchyard-ts/harnessed`](packages/harnessed)                 | Model-based tests through harnessed                               |
| [`@switchyard-ts/interop`](packages/interop)                     | xstate JSON and SCXML, both ways, codegen, Drizzle and Prisma     |
| [`@switchyard-ts/inspector`](packages/inspector)                 | The Stately Inspector                                             |
| [`@switchyard-ts/cli`](packages/cli)                             | `switchyard diagram\|export\|import\|design`, and a Vite plugin   |
| [`@switchyard-ts/eslint-plugin`](packages/eslint-plugin)         | Unreachable states, unknown guards, non-exhaustive switches       |
| [`@switchyard-ts/skills`](packages/skills)                       | The authoring and design skills for coding agents                 |

Contributing: [CONTRIBUTING.md](CONTRIBUTING.md). The plan and each design decision are in the
[knowledge base](https://joegaudet.com/switchyard/docs/index.html).

## With or without Veneer

[Veneer](https://joegaudet.com/veneer/) is a downstream distribution of Ember. It is optional.
Switchyard does not import it, and it works the same on stock Ember. Veneer is not released yet,
so no Veneer package is on npm.

Veneer does not change a machine, because a machine is a TypeScript class. In a template, an
argument of `send` can be an object literal.

Without Veneer (stock Ember):

```gts
import { hash } from '@ember/helper'

<template>
  <button type="button" {{on "click" (send this.cart "add" (hash sku=@item.sku qty=1))}}>Add</button>
</template>
```

With Veneer:

```gts
<template>
  <button type="button" {{on "click" (send this.cart "add" { sku: @item.sku, qty: 1 })}}>Add</button>
</template>
```

The Vite plugin `veneerLiterals()` changes the literal to the `(hash)` call of the first example.
The `add` transition gets the same object. Before ember-source 7.1, `hash` is not a keyword. Then
use `veneerLiterals({ importHelpers: true })`. To keep a state in the URL, use `bindField` with
`{ mode: 'accessor' }` on a controller. It works on stock Ember.

## License

MIT
