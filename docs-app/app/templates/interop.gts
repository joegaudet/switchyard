<template>
  <h1>xstate and SCXML</h1>
  <p>Switchyard runs the same semantics as xstate v5. <code>@switchyard-ts/interop</code> moves machines between the two.</p>
  <ul>
    <li><code>toXState(Fetch)</code>: xstate JSON, for Stately Studio and its visualiser. Tests check it against xstate itself: the same events give the same states.</li>
    <li><code>fromXState(json, implementations)</code>: run an xstate config on Switchyard.</li>
    <li><code>toClassSource(json)</code>: generate a decorated class from an xstate config, the start of a migration. <code>npx switchyard import machine.json --name Fetch</code> does the same.</li>
    <li><code>toScxml(Fetch)</code> and <code>fromScxml(xml)</code>: the W3C format, with an exact round trip.</li>
    <li><code>toDrizzle(Order)</code> and <code>toPrisma(Order)</code>: a table or a model with one state column for each region. <code>toRowCodec(Order)</code>: <code>toRow</code> and <code>fromRow</code>, so a server restores the real machine from a row. <a href="#/design">Design a machine</a> shows each of them for one machine.</li>
  </ul>
  <h2>The Stately Inspector</h2>
  <pre><code class="language-typescript">import &lbrace; createBrowserInspector &rbrace; from '@statelyai/inspect'
import &lbrace; connectInspector &rbrace; from '@switchyard-ts/inspector'

connectInspector(this.fetch, createBrowserInspector())</code></pre>
  <p>The machine, and each machine that it spawns or invokes, appears live in the inspector.</p>
  <p>To change what it sends, copy its source into your app (<a href="#/copy">Copy the source</a>):</p>
  <pre><code class="language-bash">npx @switchyard-ts/cli add inspector</code></pre>
</template>
