import { Table } from '@ember-joinery/ember'

<template>
  <h1>Compared</h1>
  <p>
    Below are three ways to write the same machine. The machine is a submit button. It is idle, then
    busy while it saves, then it shows success or an error. All three run statecharts with the same
    semantics. They differ in where the machine lives and how Ember sees it.
  </p>
  <h2>Switchyard</h2>
  <pre><code class="language-typescript">class Button extends State &lbrace;
  private declare readonly brand: never
  static Idle = Button.of('idle')
  static Busy = Button.of('busy')
  static Success = Button.of('success')
  static Error = Button.of('error')
&rbrace;

class Submit extends Machine&lt;Button&gt; &lbrace;
  constructor(private save: () =&gt; Promise&lt;void&gt;) &lbrace; super() &rbrace;

  @transition(&lbrace; from: [Button.Idle, Button.Success, Button.Error], to: Button.Busy &rbrace;)
  submit() &lbrace;&rbrace;

  @invoke(Button.Busy, &lbrace; onDone: Button.Success, onError: Button.Error &rbrace;)
  run() &lbrace; return this.save() &rbrace;
&rbrace;

// in a component
button = machine(this, new Submit(() =&gt; this.args.onSubmit()))</code></pre>
  <h2>xstate v5</h2>
  <pre><code class="language-typescript">const submitMachine = setup(&lbrace;
  actors: &lbrace; save: fromPromise(async (&lbrace; input &rbrace;) =&gt; input.save()) &rbrace;,
&rbrace;).createMachine(&lbrace;
  initial: 'idle',
  states: &lbrace;
    idle: &lbrace; on: &lbrace; SUBMIT: 'busy' &rbrace; &rbrace;,
    busy: &lbrace; invoke: &lbrace; src: 'save', input: (&lbrace; context &rbrace;) =&gt; context, onDone: 'success', onError: 'error' &rbrace; &rbrace;,
    success: &lbrace; on: &lbrace; SUBMIT: 'busy' &rbrace; &rbrace;,
    error: &lbrace; on: &lbrace; SUBMIT: 'busy' &rbrace; &rbrace;,
  &rbrace;,
&rbrace;)
// in Ember: create an actor, subscribe, copy its snapshot into tracked state, stop it on destroy</code></pre>
  <h2>ember-statecharts</h2>
  <pre><code class="language-typescript">statechart = useMachine(this, () =&gt; (&lbrace;
  machine: buttonMachine.withConfig(&lbrace; services: &lbrace; onSubmit: this.args.onSubmit &rbrace; &rbrace;),
&rbrace;))
// buttonMachine: an xstate v4 createMachine config like the one above</code></pre>
  <p>
    If you use ember-concurrency for async work, a machine can run your existing tasks. See
    <a href="#/ember-concurrency">With ember-concurrency</a>.
  </p>
  <h2>Side by side</h2>
  <Table class="matrix" as |t|>
    <t.Header><t.Row><t.Head></t.Head><t.Head>Switchyard</t.Head><t.Head>xstate v5</t.Head><t.Head>ember-statecharts</t.Head></t.Row></t.Header>
    <t.Body>
      <t.Row><t.Cell>A machine is</t.Cell><t.Cell>a class with decorators</t.Cell><t.Cell>a config object</t.Cell><t.Cell>an xstate v4 config object</t.Cell></t.Row>
      <t.Row><t.Cell>States are</t.Cell><t.Cell>real-enums values</t.Cell><t.Cell>strings</t.Cell><t.Cell>strings</t.Cell></t.Row>
      <t.Row><t.Cell>Events are</t.Cell><t.Cell>typed methods</t.Cell><t.Cell><code>send(&lbrace; type &rbrace;)</code></t.Cell><t.Cell><code>send('TYPE')</code></t.Cell></t.Row>
      <t.Row><t.Cell>Context is</t.Cell><t.Cell><code>@tracked</code> fields</t.Cell><t.Cell>immutable, with <code>assign</code></t.Cell><t.Cell>immutable, with <code>assign</code></t.Cell></t.Row>
      <t.Row><t.Cell>Hierarchy, parallel, history, guards, delays</t.Cell><t.Cell>✓</t.Cell><t.Cell>✓</t.Cell><t.Cell>✓ (xstate v4)</t.Cell></t.Row>
      <t.Row><t.Cell>Invoked and spawned actors, system, emit</t.Cell><t.Cell>✓</t.Cell><t.Cell>✓</t.Cell><t.Cell>xstate v4's subset</t.Cell></t.Row>
      <t.Row><t.Cell>Templates track it</t.Cell><t.Cell>✓, directly</t.Cell><t.Cell>by hand</t.Cell><t.Cell>✓, through a resource</t.Cell></t.Row>
      <t.Row><t.Cell>Stops with its owner</t.Cell><t.Cell>✓ <code>machine(this, …)</code></t.Cell><t.Cell>by hand</t.Cell><t.Cell>✓</t.Cell></t.Row>
      <t.Row><t.Cell>Test waiters for timers and invokes</t.Cell><t.Cell>✓</t.Cell><t.Cell>by hand</t.Cell><t.Cell>No</t.Cell></t.Row>
      <t.Row><t.Cell>Diagrams from code</t.Cell><t.Cell>✓ Mermaid, DOT, SVG, live</t.Cell><t.Cell>Stately Studio</t.Cell><t.Cell>through xstate</t.Cell></t.Row>
      <t.Row><t.Cell>Stately Inspector</t.Cell><t.Cell>✓ <code>connectInspector</code></t.Cell><t.Cell>✓</t.Cell><t.Cell>No</t.Cell></t.Row>
      <t.Row><t.Cell>Model-based testing</t.Cell><t.Cell>✓ on harnessed</t.Cell><t.Cell><code>@xstate/graph</code></t.Cell><t.Cell>No</t.Cell></t.Row>
      <t.Row><t.Cell>Last release (Nov 2026)</t.Cell><t.Cell>0.x</t.Cell><t.Cell>5.x, active</t.Cell><t.Cell>0.16.1, Feb 2023</t.Cell></t.Row>
    </t.Body>
  </Table>
  <p>
    If your team already uses xstate configs, or shares machines with a React codebase, xstate is
    the better fit. Switchyard can export to xstate and import from it. Switchyard is for machines
    that live in an Ember app. Use it if you want them to read like the rest of your classes.
  </p>
</template>
