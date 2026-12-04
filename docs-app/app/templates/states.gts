import LightDemo from 'docs-app/components/demos/light-demo'

<template>
  <h1>States</h1>
  <p>
    States are values of a <code>State</code> enum, a subclass of real-enums' <code>Enum</code>. So
    a state has a label, and it can carry an icon or a CSS class. It has <code>@is()</code>
    predicates for templates, and it works with <code>match()</code> for exhaustive branching. The
    first member is the initial state.
  </p>
  <p>
    The <code>brand</code> line is type-only and emits nothing. TypeScript compares classes by
    shape. Without the brand, two enums with the same members are the same type. A private member
    makes each enum a separate type. Then <code>m.can()</code> refuses a state of another machine.
    The <code>switchyard/state-brand</code> lint rule adds the line for you.
  </p>
  <pre><code class="language-typescript">class Light extends State&lt;Crossing&gt; &lbrace;
  private declare readonly brand: never
  static Green = Light.of('green')
  static Yellow = Light.of('yellow')
  static Red = Light.of('red', &lbrace; children: Crossing &rbrace;)
  static Off = Light.of('off', &lbrace; final: true &rbrace;)

  @is() accessor isRed!: boolean // in an Ember app: @is() declare isRed: boolean
&rbrace;</code></pre>
  <h2>Nesting</h2>
  <p>
    A compound state names the enum of its children. Each level is its own enum, so each level stays
    exhaustive on its own. If you add a crossing state, <code>Light</code> does not change.
    <code>m.state</code> is always the top level. <code>m.matches(Crossing.Walk)</code> asks at any
    depth.
  </p>
  <p>
    The parent class also names the enum of its children:
    <code>extends State&lt;Crossing&gt;</code>. So TypeScript knows each state that the machine has.
    <code>m.matches()</code> and <code>m.can()</code> accept <code>Crossing.Walk</code> and reject a
    state of another machine. <code>children</code> must be the enum it names. A state with several
    child enums (or regions) names them all: <code>State&lt;Bold | Italic&gt;</code>.
  </p>
  <h2>Final states</h2>
  <p>
    When the machine enters a final state, the parent of that state completes. A final state at the
    top level finishes the machine. Its status becomes <code>done</code>, and it stops its timers
    and actors. It ignores further events.
  </p>
  <h2>History</h2>
  <p>
    <code>Step.of('details', &lbrace; children: Details, history: 'deep' &rbrace;)</code> remembers
    where you were inside <code>details</code>. A transition to <code>history(Step.Details)</code>
    resumes it. <code>shallow</code> remembers the child, and <code>deep</code> remembers every
    level. If the history is empty, the transition enters the initial child. The wizard demo uses
    history for "Edit".
  </p>
  <LightDemo />
</template>
