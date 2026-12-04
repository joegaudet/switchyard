import FetchDemo from 'docs-app/components/demos/fetch-demo'

<template>
  <h1>Events and guards</h1>
  <p>
    A method with the <code>@transition</code> decorator is an event. When you call the method, it
    sends the event. Its body runs as the action of the transition, with the arguments that you
    passed.
  </p>
  <pre><code class="language-typescript">@transition(&lbrace; from: FetchState.Failed, to: history(FetchState.Loading), guard: (m: Fetch) =&gt; m.hasRetriesLeft &rbrace;)
@transition(&lbrace; from: FetchState.Done, to: FetchState.Idle &rbrace;) // a second source for the same event
retry() &lbrace;
  this.retries++
&rbrace;</code></pre>
  <ul>
    <li><strong>No <code>from</code></strong>: every state handles the event. <strong>No <code>to</code></strong>: the body runs, but no state exits or enters.</li>
    <li><strong>Stacked decorators</strong> give one event several sources. When two can apply, the decorator that comes first wins.</li>
    <li><strong>Guards</strong> read a getter (or field) through the machine: <code>(m: Fetch) =&gt; m.hasRetriesLeft</code>. So they read your tracked context, and TypeScript checks the name. The chart labels the guard <code>hasRetriesLeft</code>. Combine them with <code>and()</code>, <code>or()</code> and <code>not()</code>. A guard can also be the name of the getter, as a string. An unknown guard name throws when the machine starts, and the ESLint plugin finds it sooner.</li>
    <li><strong><code>event</code></strong> names the event when the method name cannot be the event name. That occurs when the name is one of the machine's own members (<code>stop</code>, <code>send</code>, <code>state</code>), or not an identifier. <code>@transition(&lbrace; event: 'stop', … &rbrace;) onStop() &lbrace;&rbrace;</code>: then <code>onStop()</code> sends <code>stop</code>.</li>
    <li><strong><code>m.can(FetchState.Loading)</code></strong> asks whether an event can enter the state now, guards included. When several events lead there, <code>m.can(FetchState.Loading, &lbrace; via: m.retry &rbrace;)</code> asks about one. Templates use it to disable buttons. <code>m.can.retry</code> asks about an event by name.</li>
  </ul>
  <h2>One event at a time</h2>
  <p>
    Events run to completion. When an action calls an event method, the machine queues the event.
    The event runs after the current event, never in the middle of it. Event bodies are synchronous.
    If one returns a promise, you get a warning, because async work belongs in
    <a href="#/async">@invoke</a>.
  </p>
  <h2>Unhandled events</h2>
  <p>
    An event that the current state does not handle does nothing. In development, the machine also
    gives a warning. Set <code>static strict = true</code> on a machine to make it throw instead.
    <code>m.send('retry')</code> is the untyped way to send.
  </p>
  <FetchDemo />
</template>
