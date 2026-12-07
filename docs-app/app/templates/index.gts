import FetchDemo from 'docs-app/components/demos/fetch-demo'

<template>
  <h1>Getting started</h1>
  <p>
    Switchyard is a statechart library for Ember. A machine is a class. Its states are
    <a href="https://ember-workbench.dev/real-enums/">real-enums</a> values, and its events are decorated
    methods. Its context is ordinary <code>@tracked</code> fields. It runs on SCXML semantics, the
    same as xstate v5. It has everything that xstate has: hierarchy, parallel regions, history,
    guards, delays, invoked and spawned actors.
  </p>
  <pre><code class="language-bash">npm install @switchyard-ts/core @switchyard-ts/ember @real-enums/core</code></pre>
  <p>
    Below is a whole machine. Press <em>Fetch</em> with the API down. The fetch fails, and
    <em>Retry</em> resumes where it was (that is the <code>history</code> target). After three
    retries the guard blocks the retry, and the button disables itself, because <code>can</code>
    asks the machine. Untick the box, and a retry then succeeds. The chart below the demo is the
    machine itself, drawn live.
  </p>
  <FetchDemo />
  <h2>What you used</h2>
  <ul>
    <li><code>State.of('loading', &lbrace; children, history &rbrace;)</code>: states, nested, with history.</li>
    <li><code>@transition(&lbrace; from, to, guard &rbrace;)</code>: <code>fetch.retry()</code> sends the event. The method body is the action.</li>
    <li><code>@invoke</code>: async work that runs while a state is active. The machine cancels it (its signal aborts) when the state exits.</li>
    <li><code>@after</code>: a timer that belongs to a state.</li>
    <li><code>machine(this, new Fetch())</code>: starts the machine, and stops it when Ember destroys the component.</li>
  </ul>
  <p>Next: <a href="#/states">States</a>.</p>
</template>
