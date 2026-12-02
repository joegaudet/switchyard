---
'@switchyard-ts/cli': minor
'@switchyard-ts/interop': minor
'@switchyard-ts/skills': minor
---

Design a machine as one interactive page.

- `@switchyard-ts/cli`: `switchyard design new|check|build` makes a page from `machine.ts`,
  `design.ts` (`defineDesign`, from `@switchyard-ts/cli/design`) and `ui.html`. The page runs the
  machine with its rendered UI, a live chart, a live XML (SCXML) view, each target and
  walkthroughs that `check` runs.
- `@switchyard-ts/interop`: `toDrizzle`, `toPrisma` and `toRowCodec` give a table, a model and row
  functions with one state column for each region.
- `@switchyard-ts/skills`: `npx switchyard-skills` also installs the `switchyard-design` skill and
  the rule `.claude/rules/switchyard-state-machines.md`.
