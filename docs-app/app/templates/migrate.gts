<template>
  <h1>Migrating</h1>
  <h2>From ember-statecharts</h2>
  <p>
    Switchyard continues the idea of ember-statecharts: statecharts as the behaviour of a component.
    It does this without the xstate v4 config underneath.
  </p>
  <ol>
    <li><strong>Generate the class.</strong> Export the config of your machine to JSON. Run <code>npx switchyard import machine.json --name Button</code>. You get the state enums, the event methods, getter stubs for guards and async stubs for invoked services. Each has a TODO mark. The command does not guess: it lists each part that it cannot convert in a comment.</li>
    <li><strong>Move the implementations in.</strong> Guards become getters. Actions become the bodies of event methods or <code>@onEntry</code>/<code>@onExit</code> methods. Services become <code>@invoke</code> methods. Context becomes <code>@tracked</code> fields: replace each <code>assign</code> with an assignment.</li>
    <li><strong>Swap the resource.</strong> <code>statechart = useMachine(this, () =&gt; (&lbrace; machine &rbrace;))</code> becomes <code>button = machine(this, new Button())</code>.</li>
    <li><strong>Update the templates.</strong> <code>this.statechart.state.matches('busy')</code> becomes <code>this.button.matches(Button.Busy)</code>, or <code>this.button.state.isBusy</code> with an <code>@is()</code> predicate. <code>this.statechart.send('SUBMIT')</code> becomes <code>this.button.submit()</code>, or <code>(send this.button "submit")</code> in a template.</li>
    <li><strong>Drop the waiters you wrote.</strong> <code>settled()</code> already waits for invokes and timers.</li>
  </ol>
  <h2>From ember-concurrency</h2>
  <p>
    Keep your tasks. Put the states that they imply into a machine. Run each task from an
    <code>@invoke</code> method with <code>perform()</code>. Then the machine cancels the task when
    it leaves the state. Move a task into a plain <code>async</code> <code>@invoke</code> method
    once the machine is its only caller. See
    <a href="#/ember-concurrency">With ember-concurrency</a>.
  </p>
  <h2>From xstate</h2>
  <p>
    The semantics are the same, so the behaviour stays the same. Tests check <code>toXState</code>
    and <code>fromXState</code> against xstate itself. You can also keep the config.
    <code>fromXState(json, &lbrace; guards, actions, actors &rbrace;)</code> runs it on Switchyard's
    interpreter. You then drive the interpreter with <code>createInterpreter</code>.
  </p>
  <p>Switchyard matches event names as xstate v5 does: exactly, or with <code>x.*</code> and <code>*</code>.</p>
</template>
