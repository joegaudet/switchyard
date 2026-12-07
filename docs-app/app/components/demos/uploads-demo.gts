import Component from '@glimmer/component'
import { on } from '@ember/modifier'
import { Button, Progress } from '@ember-joinery/ember'
import { can, machine, send } from '@switchyard-ts/ember'
import { Example } from 'docs-app/components/example'
import { Upload, Uploader } from 'docs-app/machines/uploads'
import source from 'docs-app/machines/uploads.ts?raw'

let n = 0

export default class UploadsDemo extends Component {
  uploader = machine(this, new Uploader())

  add = () => this.uploader.add(`photo-${++n}.jpg`)

  <template>
    <Example @title="An upload queue of spawned actors" @machine={{this.uploader}} @source={{source}}>
      <p>Queue: <span class="state">{{this.uploader.state.label}}</span> ·
        {{this.uploader.completed}}/{{this.uploader.files.length}} finished</p>
      <Button type="button" {{on "click" this.add}}>Add a file</Button>
      <ul>
        {{#each this.uploader.files as |file|}}
          <li>
            {{file.file}} <Progress @value={{file.progress}} aria-label={{file.file}} class="upload-progress" />
            <span class="state">{{file.state.label}}</span>
            {{#if (can file Upload.Cancelled)}}
              <Button type="button" @variant="outline" @size="sm" {{on "click" (send file "cancel")}}>Cancel</Button>
            {{/if}}
          </li>
        {{/each}}
      </ul>
    </Example>
  </template>
}
