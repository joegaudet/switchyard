import { Table } from '@ember-joinery/ember'

<template>
  <h1>Copy the source</h1>
  <p>
    Use the Switchyard packages from npm, or copy the source of a part into your app and own it.
    The <code>switchyard</code> command of <code>@switchyard-ts/cli</code> copies a part, as the
    <code>add</code> command of shadcn/ui does.
  </p>
  <pre><code class="language-bash">npx @switchyard-ts/cli add announcer</code></pre>
  <p>
    The CLI writes the source of <code>&lt;SwitchyardAnnouncer&gt;</code> into
    <code>app/switchyard/announcer.gts</code>. Then it installs the npm packages that the copy
    imports, with the package manager of your lockfile. Import the copy, and change it as necessary.
  </p>
  <pre><code class="language-typescript">import &lbrace; SwitchyardAnnouncer &rbrace; from 'my-app/switchyard/announcer'</code></pre>
  <p>
    <code>npx @switchyard-ts/cli list</code> shows the parts. <code>--all</code> copies all of
    them. When <code>@switchyard-ts/cli</code> is in the devDependencies of your app,
    <code>npx switchyard add announcer</code> does the same. Without it,
    <code>npx switchyard</code> runs a different npm package.
  </p>
  <h2>The parts</h2>
  <Table as |t|>
    <t.Header><t.Row><t.Head>Part</t.Head><t.Head>What it copies</t.Head><t.Head>The copy</t.Head></t.Row></t.Header>
    <t.Body>
      <t.Row><t.Cell><code>announcer</code></t.Cell><t.Cell><code>&lt;SwitchyardAnnouncer&gt;</code>, the live region for screen readers (<a href="#/accessibility">Accessibility</a>)</t.Cell><t.Cell><code>app/switchyard/announcer.gts</code></t.Cell></t.Row>
      <t.Row><t.Cell><code>debug</code></t.Cell><t.Cell><code>&lt;SwitchyardDebug&gt;</code>, the live statechart of a machine (<a href="#/diagrams">Diagrams</a>)</t.Cell><t.Cell><code>app/switchyard/debug.gts</code></t.Cell></t.Row>
      <t.Row><t.Cell><code>resource</code></t.Cell><t.Cell><code>machineResource</code>, a machine as a resource (<a href="#/ember">In Ember</a>)</t.Cell><t.Cell><code>app/switchyard/resource.ts</code></t.Cell></t.Row>
      <t.Row><t.Cell><code>ember-concurrency</code></t.Cell><t.Cell><code>perform()</code>, which runs a task from <code>@invoke</code> (<a href="#/ember-concurrency">With ember-concurrency</a>)</t.Cell><t.Cell><code>app/switchyard/ember-concurrency/index.ts</code></t.Cell></t.Row>
      <t.Row><t.Cell><code>inspector</code></t.Cell><t.Cell><code>connectInspector()</code>, which sends a machine to the Stately Inspector (<a href="#/interop">xstate and SCXML</a>)</t.Cell><t.Cell><code>app/switchyard/inspector/index.ts</code></t.Cell></t.Row>
    </t.Body>
  </Table>
  <p>
    The CLI does not copy <code>@switchyard-ts/core</code>. It also does not copy the Ember wiring
    of <code>@switchyard-ts/ember</code>: tracking, lifetimes, test waiters and the helpers
    <code>machine</code>, <code>send</code>, <code>matches</code> and <code>can</code>. Install
    them from npm, and import <code>@switchyard-ts/ember</code> one time (see
    <a href="#/ember">In Ember</a>). The wiring configures Switchyard when it loads. Thus, an app
    must have only one copy of it.
  </p>
  <h2>What you get</h2>
  <ul>
    <li>
      <strong>The source of this version.</strong> Each release of <code>@switchyard-ts/cli</code>
      has the source of the same release.
    </li>
    <li>
      <strong><code>switchyard.json</code>.</strong> The first <code>add</code> writes it: the
      folder of the copies, and a hash of each file that it wrote. Commit it with the copies.
    </li>
    <li>
      <strong>TypeScript.</strong> The copies are <code>.gts</code> and <code>.ts</code> files. Your
      app needs TypeScript and <code>@babel/plugin-transform-typescript</code>.
    </li>
    <li>
      <strong>Imports from npm.</strong> A copy imports the Switchyard packages that it uses, for
      example <code>@switchyard-ts/core</code>. The CLI installs them at the version of the release.
    </li>
  </ul>
  <h2>Update a copy</h2>
  <p>
    Run <code>add</code> again with the new version. The CLI updates each copy that you did not
    change. It does not overwrite a copy that you changed: it asks, or it keeps your file and tells
    you.
  </p>
  <pre><code class="language-bash">npx @switchyard-ts/cli@latest add announcer --dry-run              # the files that change
npx @switchyard-ts/cli@latest add announcer --diff announcer.gts   # the change to one file
npx @switchyard-ts/cli@latest add announcer --overwrite            # use the new version</code></pre>
  <Table as |t|>
    <t.Header><t.Row><t.Head>Option</t.Head><t.Head>What it does</t.Head></t.Row></t.Header>
    <t.Body>
      <t.Row><t.Cell><code>--path &lt;path&gt;</code></t.Cell><t.Cell>The folder of the copies. The default is <code>app/switchyard</code>.</t.Cell></t.Row>
      <t.Row><t.Cell><code>--cwd &lt;cwd&gt;</code></t.Cell><t.Cell>The folder of your app. The default is the current folder.</t.Cell></t.Row>
      <t.Row><t.Cell><code>--yes</code></t.Cell><t.Cell>Do not ask. Files that you changed stay as they are.</t.Cell></t.Row>
      <t.Row><t.Cell><code>--overwrite</code></t.Cell><t.Cell>Overwrite the files that exist.</t.Cell></t.Row>
      <t.Row><t.Cell><code>--dry-run</code></t.Cell><t.Cell>Show the changes, and write nothing.</t.Cell></t.Row>
      <t.Row><t.Cell><code>--diff [file]</code></t.Cell><t.Cell>Show the diffs: the first five changed files, or the named file.</t.Cell></t.Row>
      <t.Row><t.Cell><code>--view [file]</code></t.Cell><t.Cell>Show the files of this version: the first five, or the named file.</t.Cell></t.Row>
    </t.Body>
  </Table>
</template>
