import WizardDemo from 'docs-app/components/demos/wizard-demo'

<template>
  <h1>Diagrams</h1>
  <p>
    Each chart in this guide comes from the class itself. You do not have a second source to keep up
    to date. <code>@switchyard-ts/graph</code> reads a machine and draws it.
  </p>
  <pre><code class="language-typescript">import &lbrace; toGraph, toMermaid, toDot, toSvg, describeInterface, interfaceToMermaid, topology &rbrace; from '@switchyard-ts/graph'

toMermaid(toGraph(Fetch))          // stateDiagram-v2, renders in GitHub READMEs and PRs
toDot(toGraph(Fetch))              // Graphviz
await toSvg(toGraph(Fetch))        // laid out by ELK, as on this page
interfaceToMermaid(describeInterface(Fetch)) // events, guards, actions, invokes
topology(uploader)                 // the live tree of spawned and invoked machines</code></pre>
  <h2>Live, in your app</h2>
  <p>
    <code>&lt;SwitchyardDebug @machine=\{{this.wizard}} /&gt;</code> from
    <code>@switchyard-ts/ember/debug</code> draws the machine and follows it. The active states
    light up, and each transition flashes when the machine takes it. Outside Ember, it is the
    <code>&lt;switchyard-diagram&gt;</code> element from <code>@switchyard-ts/graph/viewer</code>.
    Try it in the
    <a href="https://ember-workbench.dev/switchyard/stories/#/story/Switchyard/Debug">Debug story</a>.
  </p>
  <p>To change its markup, copy its source into your app (<a href="#/copy">Copy the source</a>):</p>
  <pre><code class="language-bash">npx @switchyard-ts/cli add debug</code></pre>
  <h2>From the command line, or at build time</h2>
  <pre><code class="language-bash">npx switchyard diagram app/machines/fetch.ts --legacy                 # Mermaid
npx switchyard diagram app/machines/fetch.ts --legacy --format svg > fetch.svg
npx switchyard diagram app/machines/fetch.ts --legacy --format interface  # with payload types</code></pre>
  <p>
    With the Vite plugin, <code>import chart from './fetch.ts?switchyard=svg'</code> renders a
    machine at build time.
  </p>
  <WizardDemo />
</template>
