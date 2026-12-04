import AuthDemo from 'docs-app/components/demos/auth-demo'

<template>
  <h1>Persistence</h1>
  <p>
    <code>m.snapshot()</code> is plain JSON. It holds the active states, what each history state
    remembers, and the context fields that you list in <code>static persist</code>.
    <code>m.restore(snapshot)</code> returns a machine to that state. It does not run entry or exit
    actions. Then it restarts the timers and invokes of the states that it restored.
  </p>
  <pre><code class="language-typescript">class Auth extends Machine&lt;Session&gt; &lbrace;
  static persist = ['user']
  …
&rbrace;

localStorage.setItem('auth', JSON.stringify(auth.snapshot()))
const result = Auth.schema()['~standard'].validate(JSON.parse(saved)) // Standard Schema
if ('value' in result) auth.restore(result.value)</code></pre>
  <p>
    <code>Machine.schema()</code> is a <a href="https://standardschema.dev">Standard Schema</a>. It
    rejects a snapshot from an older version of the machine. It does not restore part of such a
    snapshot.
  </p>
  <h2>Into a record or the URL</h2>
  <p>
    <code>bindField(machine, record, 'status')</code> keeps the state of a machine in a record
    attribute (WarpDrive, ember-data or any other record). The machine starts from the attribute and
    writes each transition back. With <code>&lbrace; mode: 'accessor' &rbrace;</code>, the binding
    turns a controller property into a view of the machine. That is how a state becomes a query
    param.
  </p>
  <AuthDemo />
</template>
