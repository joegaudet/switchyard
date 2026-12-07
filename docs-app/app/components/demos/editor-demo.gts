import Component from '@glimmer/component'
import { on } from '@ember/modifier'
import { Button, Toggle } from '@ember-joinery/ember'
import { htmlSafe } from '@ember/template'
import { machine, send } from '@switchyard-ts/ember'
import { Example } from 'docs-app/components/example'
import { Formatting } from 'docs-app/machines/editor'
import source from 'docs-app/machines/editor.ts?raw'

export default class EditorDemo extends Component {
  format = machine(this, new Formatting())

  // Toggle.On is a state of both bold and italic. matches() cannot tell them apart, so ask each region.
  get bold() {
    return this.format.bold.isOn
  }

  get italic() {
    return this.format.italic.isOn
  }

  get style() {
    const s = this.format.state
    return htmlSafe(`font-weight:${s.bold.isOn ? 700 : 400};font-style:${s.italic.isOn ? 'italic' : 'normal'};text-align:${s.align.value}`)
  }

  <template>
    <Example @title="Three regions, one machine" @machine={{this.format}} @source={{source}}>
      <Toggle @variant="outline" @pressed={{this.bold}} @onPressedChange={{send this.format "toggleBold"}}>Bold</Toggle>
      <Toggle @variant="outline" @pressed={{this.italic}} @onPressedChange={{send this.format "toggleItalic"}}>Italic</Toggle>
      <Button type="button" @variant="secondary" {{on "click" (send this.format "alignLeft")}}>Left</Button>
      <Button type="button" @variant="secondary" {{on "click" (send this.format "alignCenter")}}>Center</Button>
      <Button type="button" @variant="secondary" {{on "click" (send this.format "alignRight")}}>Right</Button>
      <p style={{this.style}}>The quick brown fox jumps over the lazy dog.</p>
      <p><small>bold <span class="state">{{this.format.bold.value}}</span> ·
        italic <span class="state">{{this.format.italic.value}}</span> ·
        align <span class="state">{{this.format.align.value}}</span></small></p>
    </Example>
  </template>
}
