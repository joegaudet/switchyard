# @switchyard-ts/cli

```bash
npx switchyard diagram app/machines/fetch.ts [--format mermaid|dot|svg|interface] [--legacy]
npx switchyard export app/machines/fetch.ts --format xstate|scxml
npx switchyard import machine.json --name Fetch   # or machine.scxml
```

`--legacy` compiles decorators the way Ember apps do. `@switchyard-ts/cli/vite` serves
`import chart from './fetch.ts?switchyard=svg'` at build time.

## Design a machine

```bash
npx switchyard design new docs/machines/checkout --title "Checkout machine" --class CheckoutMachine --owner "Web team"
npx switchyard design check docs/machines/checkout
npx switchyard design build docs/machines/checkout [--out page.html] [--artifact copy.html]
```

A design is `machine.ts`, `design.ts` (`defineDesign` from `@switchyard-ts/cli/design`) and
`ui.html`. `build` writes one page with no outside requests: the rendered UI on the real machine,
a live chart, a live XML (SCXML) view, the machine as xstate JSON, Mermaid, Drizzle, Prisma and
server code, and walkthroughs that `check` runs. The type check needs `typescript`.

When the repo has a skillsaw livery (`livery` in `.skillsaw/config.json`), the page uses its
project name, logo, accent colours and fonts. With no livery, the page has the Switchyard look.

Guide: **https://ember-workbench.dev/switchyard/guide/#/diagrams** and
**https://ember-workbench.dev/switchyard/guide/#/design** · MIT
