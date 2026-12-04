<template>
  <h1>Design a machine</h1>
  <p>
    Before you build a screen, design its machine as one page that people can use. The page runs the
    real Switchyard machine with a rendered UI, a live chart and a live XML view. It also shows the
    machine as each target. The targets are xstate JSON, Mermaid, a Drizzle table, a Prisma model
    and server code. Each walkthrough on the page is also a check in the build.
  </p>
  <p>
    The <code>switchyard-design</code> skill makes such a page with a coding agent, and can publish
    it as a claude.ai artifact. The <code>switchyard design</code> command builds it.
  </p>
  <pre><code class="language-bash">npm i -D @switchyard-ts/cli @switchyard-ts/skills typescript
npx switchyard-skills   # writes the skills and the state machine rule into .claude/</code></pre>
  <p>
    Then ask the agent: <em>"Design the state machine for the checkout page."</em> The agent reads
    the code and asks 12 questions. It writes the walkthroughs first, then the model, then the UI.
  </p>

  <h2>Example: an order with payment</h2>
  <p>
    The build makes this page from
    <a href="https://github.com/joegaudet/switchyard/tree/main/docs-app/designs/order">three files</a>.
    Play a walkthrough, or click the buttons in the rendered UI. The chart, the state readout and
    the log follow each event.
    <a href="./designs/order.html" target="_blank" rel="noopener">Open the full page</a>.
  </p>
  <iframe class="design-frame" src="./designs/order.html" title="Order machine design" loading="lazy"></iframe>

  <h2>The XML view</h2>
  <p>
    The <strong>XML (SCXML)</strong> tab is the same machine as W3C SCXML, and it is live. Send an
    event below. The active states and the transitions of the last event then have a mark. The
    reason for each transition is a comment above it. The state ids are the paths on the chart. So a
    person or an agent can read the XML and the chart together.
  </p>
  <iframe class="design-frame is-part" src="./designs/order.html#tab=xml&amp;embed=machine" title="The order machine as live SCXML" loading="lazy"></iframe>
  <p>
    The build reads the XML back with <code>fromScxml</code> and compares the states and the
    transitions with the model. A difference fails the check, so the XML is always correct.
  </p>

  <h2>One machine, each target</h2>
  <p>
    The other tabs are the same machine in the format of each target.
    <code>@switchyard-ts/interop</code> generates the code from the class. No person writes it a
    second time.
  </p>
  <table>
    <thead><tr><th>Tab</th><th>Function</th><th>Use</th></tr></thead>
    <tbody>
      <tr><td>Class</td><td>the source</td><td>The Switchyard model. Its JSDoc is the notes and the reasons.</td></tr>
      <tr><td>XML (SCXML)</td><td><code>toScxml</code>, <code>fromScxml</code></td><td>The W3C format, for other tools and for a review.</td></tr>
      <tr><td>xstate</td><td><code>toXState</code></td><td>xstate v5 JSON, for Stately Studio.</td></tr>
      <tr><td>Mermaid</td><td><code>toMermaid</code></td><td>A diagram for a README or a pull request.</td></tr>
      <tr><td>Drizzle</td><td><code>toDrizzle</code></td><td>A table with one state column for each region.</td></tr>
      <tr><td>Prisma</td><td><code>toPrisma</code></td><td>A model with one state column for each region.</td></tr>
      <tr><td>Server</td><td><code>toRowCodec</code></td><td><code>toRow</code> and <code>fromRow</code>: the row functions for the server.</td></tr>
    </tbody>
  </table>
  <iframe class="design-frame is-part" src="./designs/order.html#tab=drizzle&amp;embed=machine" title="The order machine as a Drizzle table" loading="lazy"></iframe>
  <p>
    On the server, the same class makes each change. Load the row. Restore the machine. Send the
    event. Write the row back:
  </p>
  <pre><code class="language-typescript">import &lbrace; eq &rbrace; from 'drizzle-orm'
import &lbrace; orders &rbrace; from './schema'          // from toDrizzle(OrderMachine)
import &lbrace; fromRow, toRow &rbrace; from './order-row' // from toRowCodec(OrderMachine)

await db.transaction(async tx =&gt; &lbrace;
  const [row] = await tx.select().from(orders).where(eq(orders.id, id)).for('update')
  const order = fromRow(new OrderMachine(), row)
  order.paymentAuthorized()
  await tx.update(orders).set(toRow(order)).where(eq(orders.id, id))
&rbrace;)</code></pre>
  <p>
    A machine with a history state has no row form, and its tabs say so.
  </p>

  <h2>Example: a text editor</h2>
  <p>
    A larger machine. The selection, the format toolbar, the find bar, the save and the mode change
    independently. So each one is a region.
    <a href="./designs/text-editor.html" target="_blank" rel="noopener">Open the full page</a>.
  </p>
  <iframe class="design-frame" src="./designs/text-editor.html" title="Text editor machine design" loading="lazy"></iframe>

  <h2>The three files</h2>
  <table>
    <thead><tr><th>File</th><th>What it is</th></tr></thead>
    <tbody>
      <tr><td><code>machine.ts</code></td><td>The model. The JSDoc of a state is its note. The JSDoc of an event is the reason of its transitions.</td></tr>
      <tr><td><code>design.ts</code></td><td><code>defineDesign(&lbrace;...&rbrace;)</code>: the events for the console, the actions, the inputs and the walkthroughs.</td></tr>
      <tr><td><code>ui.html</code></td><td>The rendered UI. <code>data-send</code> sends an event. <code>data-when</code> shows a part in a state.</td></tr>
    </tbody>
  </table>
  <pre><code class="language-bash">npx switchyard design new docs/machines/checkout --title "Checkout machine" --class CheckoutMachine --owner "Web team"
npx switchyard design check docs/machines/checkout   # the type check, the words, the walkthroughs
npx switchyard design build docs/machines/checkout   # writes machine.html</code></pre>
  <p>
    <code>check</code> fails for a state with no note, a transition with no reason, or an action
    with no line. It also fails for a UI binding that names an unknown state or event. It fails too
    for a walkthrough step that does not give the result that it states. In an Ember app, add
    <code>--legacy</code>.
  </p>

  <h2>The rule</h2>
  <p>
    <code>npx switchyard-skills</code> also writes
    <code>.claude/rules/switchyard-state-machines.md</code>. It tells an agent how to identify an
    implicit state machine. One sign is a status field with three or more values where some changes
    are not permitted. Other signs are flags that depend on each other, and a change that has a
    guard or an effect. Such code becomes a <code>Machine</code> class. Independent values do not.
  </p>
</template>
