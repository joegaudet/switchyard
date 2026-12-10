# @switchyard-ts/skills

Installs the Switchyard skills and rule for coding agents.

```bash
npm i -D @switchyard-ts/skills && npx switchyard-skills
```

It writes these files into `.claude/`:

| File                                 | What it is                                                                                                                                                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `skills/switchyard/SKILL.md`         | How to write a machine: the DSL, its rules (synchronous event bodies, guards as getters, `history()`), Ember usage and tests.                                                                                                               |
| `skills/switchyard-design/`          | How to design a machine as one interactive page: an interview, the model, the rendered UI, the live chart, the live XML (SCXML), each target, and walkthroughs that are also checks. It uses `switchyard design` from `@switchyard-ts/cli`. |
| `rules/switchyard-state-machines.md` | How to see an implicit state machine in code, and when to make it a `Machine` class.                                                                                                                                                        |

Run the command again after an upgrade to get the new text. `--dry-run` lists what it writes.

Guide: **https://ember-workbench.dev/switchyard/guide/#/design** · MIT
