import AuthDemo from 'docs-app/components/demos/auth-demo'

<template>
  <h1>Accessibility</h1>
  <p>
    A state change often shows on screen in a way that a screen reader does not hear. For example, a
    spinner appears, or a message replaces a form. Announce each change that is important to the
    user.
  </p>
  <h2>Announce state changes</h2>
  <p>
    <code>&lt;SwitchyardAnnouncer&gt;</code> renders a visually hidden, polite live region. Its text
    follows the machine: the message for the deepest active state that has one. States without a
    message say nothing. Try it in the
    <a href="https://ember-workbench.dev/switchyard/stories/#/story/Switchyard/Announcer">Announcer story</a>.
  </p>
  <pre><code class="language-handlebars">&lt;SwitchyardAnnouncer @machine=\{{this.auth.session}} @messages=\{{hash
  loggingIn="Signing in…"
  expired="Your session expired. Sign in again."
}} /&gt;</code></pre>
  <p>To change its markup, copy its source into your app (<a href="#/copy">Copy the source</a>):</p>
  <pre><code class="language-bash">npx @switchyard-ts/cli add announcer</code></pre>
  <h2>Move focus on entry when the page changes</h2>
  <p>
    A step can replace the content that the user was on (a wizard step, an error screen). When it
    does, move focus to its heading from <code>@onEntry</code> or from the component that renders
    it. Keyboard and screen-reader users then start where the new content starts.
  </p>
  <h2>Disable what the machine would refuse</h2>
  <p>
    <code>can</code> knows which states the machine can enter from the current one, guards included.
    Use it to disable a control. A disabled control tells each user that the action is not
    available, not only sighted users. Add text that says why.
  </p>
  <h2>Prefer <code>aria-busy</code> over a spinner alone</h2>
  <p>Mark the region that is loading with <code>aria-busy="true"</code> while an <code>@invoke</code> runs, as the demo does.</p>
  <AuthDemo />
</template>
