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

## Copy the source of a part

```bash
npx @switchyard-ts/cli add announcer
npx @switchyard-ts/cli list
```

`add` copies the source of a Switchyard part into your Ember app, as the `add` command of
shadcn/ui does. You own the copy. Change it as necessary. `list` shows the parts:

| Part                | What it copies                                                       | From                               |
| ------------------- | -------------------------------------------------------------------- | ---------------------------------- |
| `announcer`         | `<SwitchyardAnnouncer>`, the live region for screen readers          | `@switchyard-ts/ember`             |
| `debug`             | `<SwitchyardDebug>`, the live statechart of a machine                | `@switchyard-ts/ember/debug`       |
| `resource`          | `machineResource`, a machine as a resource                           | `@switchyard-ts/ember/resource`    |
| `ember-concurrency` | `perform()`, which runs an ember-concurrency task from `@invoke`     | `@switchyard-ts/ember-concurrency` |
| `inspector`         | `connectInspector()`, which sends a machine to the Stately Inspector | `@switchyard-ts/inspector`         |

When `@switchyard-ts/cli` is in the devDependencies of your app, `npx switchyard add announcer`
does the same. Without it, `npx switchyard` runs a different npm package, `switchyard`.

The copies go into `app/switchyard/`. Then the CLI installs the npm packages that the copies
import, with the package manager of your lockfile. Install `@switchyard-ts/ember` and import it
one time: it connects machines to Ember (tracking, lifetimes, test waiters). The CLI does not copy
it, because two copies of it in one app do not work together.

The copies are TypeScript (`.gts` and `.ts`). Your app needs TypeScript and
`@babel/plugin-transform-typescript`.

| Option          | Short | What it does                                                                           |
| --------------- | ----- | -------------------------------------------------------------------------------------- |
| `--yes`         | `-y`  | Do not ask. Files that you changed stay as they are.                                   |
| `--overwrite`   | `-o`  | Overwrite the files that exist                                                         |
| `--cwd <cwd>`   | `-c`  | The folder of your app (default: the current folder)                                   |
| `--all`         | `-a`  | Add all the parts                                                                      |
| `--path <path>` | `-p`  | The folder of the copies (default: the path in `switchyard.json`, or `app/switchyard`) |
| `--silent`      | `-s`  | Show no output                                                                         |
| `--dry-run`     |       | Show the changes, and write nothing                                                    |
| `--diff [path]` |       | Show the diffs: the first five changed files, or the named file. Writes nothing        |
| `--view [path]` |       | Show the files of this version: the first five, or the named file. Writes nothing      |

The first `add` writes `switchyard.json`: the path of the copies, and a hash of each file that it
wrote. Later commands read it. Commit it with the copies.

To update the copies, run `add` again with the version that you want. A copy that you did not
change gets the new version. The CLI does not overwrite a copy that you changed without a
question:

```bash
npx @switchyard-ts/cli@latest add announcer --dry-run              # the files that change
npx @switchyard-ts/cli@latest add announcer --diff announcer.gts   # the change to one file
npx @switchyard-ts/cli@latest add announcer --overwrite            # use the new version
```

`switchyard --version` shows the version. `lib/copy.mjs` and `lib/build-registry.mjs` are the
copy engine. Each Ember Workbench library has the same files. `copy.config.json` gives the parts.

Guide: **https://ember-workbench.dev/switchyard/guide/#/diagrams**,
**https://ember-workbench.dev/switchyard/guide/#/design** and
**https://ember-workbench.dev/switchyard/guide/#/copy** · MIT
