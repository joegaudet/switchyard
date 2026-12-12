import { Table } from '@ember-joinery/ember'
import SearchDemo from 'docs-app/components/demos/search-demo'

<template>
  <h1>With ember-concurrency</h1>
  <p>
    Switchyard does not need ember-concurrency. <code>@invoke</code> already runs async work while a
    state is active. It aborts the work on exit (see <a href="#/async">Time and async work</a>). If
    your app already has tasks, a machine can run them as they are with
    <code>@switchyard-ts/ember-concurrency</code>.
  </p>
  <pre><code class="language-bash">pnpm add @switchyard-ts/ember-concurrency ember-concurrency</code></pre>
  <p>Or copy the source of <code>perform()</code> into your app, so that you can change it (<a href="#/copy">Copy the source</a>):</p>
  <pre><code class="language-bash">npx @switchyard-ts/cli add ember-concurrency</code></pre>
  <p>
    ember-concurrency's async-arrow tasks need its Babel transform in your app or addon:
    <code>'ember-concurrency/async-arrow-task-transform'</code> in the Babel plugins.
  </p>
  <h2>perform()</h2>
  <p>
    Return <code>perform(signal, task, ...args)</code> from an <code>@invoke</code> method. When the
    task finishes, the machine takes <code>onDone</code>. When it throws, the machine takes
    <code>onError</code>.
  </p>
  <pre><code class="language-typescript">import &lbrace; perform &rbrace; from '@switchyard-ts/ember-concurrency'

class Search extends Machine&lt;SearchState&gt; &lbrace;
  lookup = task(async (q: string) =&gt; &lbrace;
    await timeout(400)
    this.results = await api.search(q)
  &rbrace;)

  @invoke(SearchState.Searching, &lbrace; onDone: SearchState.Results, onError: SearchState.Failed &rbrace;)
  load(signal: AbortSignal) &lbrace;
    return perform(signal, this.lookup, this.query)
  &rbrace;
&rbrace;</code></pre>
  <h2>Cancellation</h2>
  <ul>
    <li>When the machine leaves the state, it cancels the task instance at its next
      <code>await</code>. The machine also cancels the instance when it stops. It does the same
      when Ember destroys the component or service that owns the machine.</li>
    <li>A transition with <code>reenter: true</code> enters the state again. It cancels the old
      instance and performs a new one. That is <code>restartable</code>, written as a transition.</li>
    <li>Other code can cancel a task while the state is still active. Examples are
      <code>cancelAll()</code>, or another caller that performs a restartable task. Then the task
      rejects, and the machine takes <code>onError</code>.</li>
    <li><code>await settled()</code> waits for the task, including plain promises it awaits.</li>
  </ul>
  <h2>Task modifiers as statecharts</h2>
  <Table as |t|>
    <t.Header><t.Row><t.Head>Modifier</t.Head><t.Head>In a statechart</t.Head></t.Row></t.Header>
    <t.Body>
      <t.Row><t.Cell><code>drop</code></t.Cell><t.Cell>The busy state does not handle the event, so the machine ignores a second request.</t.Cell></t.Row>
      <t.Row><t.Cell><code>restartable</code></t.Cell><t.Cell>The event re-enters the busy state, which aborts the running work.</t.Cell></t.Row>
      <t.Row><t.Cell><code>enqueue</code>, <code>keepLatest</code></t.Cell><t.Cell>Needs a queue in context. Keep the task and its modifier. Invoke it with <code>perform()</code>.</t.Cell></t.Row>
    </t.Body>
  </Table>
  <h2>Keep the task, or move to @invoke?</h2>
  <p>
    Keep a task when other code performs it, or when it uses <code>enqueue</code> or
    <code>keepLatest</code>. Also keep it when templates read <code>isRunning</code> and
    <code>last.value</code>. Move it into an <code>async</code> <code>@invoke</code> method when the
    machine is its only caller. The state already says whether it is running.
  </p>
  <h2>Search in this guide</h2>
  <p>
    The search box below is <a href="https://ember-workbench.dev/scribe/">Scribe</a>'s
    <code>&lt;Search&gt;</code>. Each new key aborts the old request. That is the
    <code>restartable</code> rule from the table above.
  </p>
  <SearchDemo />
</template>
