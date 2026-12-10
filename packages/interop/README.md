# @switchyard-ts/interop

xstate v5 JSON both ways (`toXState`, `fromXState`), a decorated class from an xstate config
(`toClassSource`), and W3C SCXML both ways (`toScxml`, `fromScxml`).

Guide: **https://ember-workbench.dev/switchyard/guide/#/interop** · MIT

## ORM targets

Three functions write server-side source from one machine class. Each function returns a
string and writes no file.

```ts
import { toDrizzle, toPrisma, toRowCodec } from '@switchyard-ts/interop'

toDrizzle(Editor, { dialect: 'pg' }) // a Drizzle schema: 'pg' (default), 'sqlite' or 'mysql'
toPrisma(Editor, { model: 'Editor' }) // a schema.prisma fragment: enums and one model
toRowCodec(Editor) // EditorRow, toRow(machine) and fromRow(new Editor(), row), with no imports
```

A machine with `@region` fields has one column for each region. Other machines have one
`state` column. A column stores the active leaf state path (`paid.shipped`), and its default is
the initial leaf.

The server uses the real machine for each transition:

```ts
const order = fromRow(new Order(), row) // restore() runs no entry action
order.ship()
await db.update(orders).set(toRow(order)).where(eq(orders.id, id))
```

Prisma Client returns the enum identifier (`paid_shipped`), not the mapped value. For Prisma,
use `toRowCodec(Order, { values: 'prisma' })`.

Limits: a history state or a nested parallel state throws an error, because one column cannot
store it. A row does not store the `static persist` fields or child actors.
