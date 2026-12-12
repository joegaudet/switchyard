---
'@switchyard-ts/cli': minor
---

`switchyard add` copies the source of a Switchyard part into your Ember app, as the `add` command
of shadcn/ui does: `npx @switchyard-ts/cli add announcer`. `switchyard list` shows the parts:
`announcer`, `debug`, `resource`, `ember-concurrency` and `inspector`. `add` again updates a copy
that you did not change, and `--dry-run`, `--diff` and `--view` show the changes first.
`switchyard --version` shows the version.
