import FetchDemo from 'docs-app/components/demos/fetch-demo'

<template>
  <h1>Time and async work</h1>
  <h2>@invoke</h2>
  <p>
    Work that runs while a state is active. The method gets an <code>AbortSignal</code>. If the
    machine leaves the state, the signal aborts. The machine ignores a late result. When the promise
    resolves, the machine takes <code>onDone</code>. When it rejects, the machine takes
    <code>onError</code>.
  </p>
  <pre><code class="language-typescript">@invoke(FetchState.Loading, &lbrace; onDone: FetchState.Done, onError: FetchState.Failed &rbrace;)
async load(signal: AbortSignal) &lbrace;
  this.user = await api.get(signal)
&rbrace;</code></pre>
  <p>
    The return value of the method sets the kind of actor. It can be a promise, another
    <code>Machine</code> (see <a href="#/actors">Actors</a>), an observable, or a cleanup function
    for callback-style work. An existing ember-concurrency task also works. See
    <a href="#/ember-concurrency">With ember-concurrency</a>.
  </p>
  <h2>@after</h2>
  <p>
    A transition on a timer. The timer starts when the machine enters its state. The machine cancels
    the timer if it leaves the state first. Machines use <code>setTimeout</code>. In tests, give a
    class a manual clock. Then move the time yourself:
  </p>
  <pre><code class="language-typescript">const clock = useManualClock(Fetch) // @switchyard-ts/test
fetch.fetch()
clock.advance(3000) // the @after(3000) transition fires now</code></pre>
  <p>
    A delay can come from the machine itself. <code>@after('greenFor', …)</code> reads the
    <code>greenFor</code> getter each time the machine enters the state.
  </p>
  <h2>Waiting from outside</h2>
  <pre><code class="language-typescript">await waitFor(fetch, f =&gt; f.matches(FetchState.Done), &lbrace; timeout: 5000 &rbrace;)
const output = await toPromise(job) // resolves with the output getter when the machine finishes</code></pre>
  <p>In Ember tests, <code>await settled()</code> also waits for pending invokes and timers.</p>
  <FetchDemo />
</template>
