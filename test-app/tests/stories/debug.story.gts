import { on } from '@ember/modifier'
import { send } from '@switchyard-ts/ember'
import { SwitchyardDebug } from '@switchyard-ts/ember/debug'
import { OrderFlow } from 'test-app/machines'

const newOrder = () => new OrderFlow().start()

export const story = {
  name: 'Switchyard/Debug',
  parameters: { order: 2 },
}

export const template = <template>
  {{#let (newOrder) as |order|}}
    <button type="button" {{on "click" (send order "ship")}}>Ship</button>
    <button type="button" {{on "click" (send order "deliver")}}>Deliver</button>
    <SwitchyardDebug @machine={{order}} style="display: block; margin-top: 12px; height: 360px" />
  {{/let}}
</template>
