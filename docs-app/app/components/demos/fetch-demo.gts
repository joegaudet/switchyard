import Component from '@glimmer/component'
import { tracked } from '@glimmer/tracking'
import { on } from '@ember/modifier'
import { Button, Checkbox, Label } from '@ember-joinery/ember'
import { can, machine, send } from '@switchyard-ts/ember'
import { Example } from 'docs-app/components/example'
import { api, Fetch, FetchState } from 'docs-app/machines/fetch'
import source from 'docs-app/machines/fetch.ts?raw'

const not = (v: boolean) => !v

export default class FetchDemo extends Component {
  fetch = machine(this, new Fetch())

  // `api` is a plain object, so the checkbox reads a tracked copy of its flag.
  @tracked failing = api.failing
  setFailing = (checked: boolean | 'indeterminate') => (this.failing = api.failing = checked === true)

  <template>
    <Example @title="Fetch, with retries" @machine={{this.fetch}} @source={{source}}>
      <p>State: <span class="state">{{this.fetch.state.label}}</span>
        {{#if this.fetch.user}}· user: <strong>{{this.fetch.user}}</strong>{{/if}}
        · retries: {{this.fetch.retries}}</p>
      <Button type="button" disabled={{not (can this.fetch FetchState.Loading via=this.fetch.fetch)}} {{on "click" (send this.fetch "fetch")}}>Fetch</Button>
      <Button type="button" disabled={{not (can this.fetch FetchState.Loading via=this.fetch.retry)}} {{on "click" (send this.fetch "retry")}}>Retry</Button>
      <Button type="button" @variant="secondary" disabled={{not (can this.fetch FetchState.Idle)}} {{on "click" (send this.fetch "reset")}}>Reset</Button>
      <div class="demo-check">
        <Checkbox id="fetch-api-down" @checked={{this.failing}} @onCheckedChange={{this.setFailing}} />
        <Label for="fetch-api-down">The API is down</Label>
      </div>
    </Example>
  </template>
}
