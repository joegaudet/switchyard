import { hash } from '@ember/helper'
import { on } from '@ember/modifier'
import { createStoryProps } from '@jig-ts/ember'
import { send, SwitchyardAnnouncer } from '@switchyard-ts/ember'
import { OrderFlow } from 'test-app/machines'

// Each render gets a new machine, so a change to a control starts the order again.
const newOrder = () => new OrderFlow().start()

export const story = {
  name: 'Switchyard/Announcer',
  parameters: { order: 1 },
  props: createStoryProps({
    shipped: { type: 'string', label: 'Shipped message', defaultValue: 'Your order has shipped' },
    delivered: { type: 'string', label: 'Delivered message', defaultValue: 'Delivered' },
    visible: {
      type: 'boolean',
      label: 'Show the live region',
      defaultValue: true,
      description: 'The region is visually hidden in an app. Screen readers read it.',
    },
  }),
}

export const template = <template>
  {{#let (newOrder) as |order|}}
    <p>Order: <strong>{{order.state.value}}</strong></p>
    <button type="button" {{on "click" (send order "ship")}}>Ship</button>
    <button type="button" {{on "click" (send order "deliver")}}>Deliver</button>
    {{#if story.props.visible}}
      <SwitchyardAnnouncer
        @machine={{order}}
        @messages={{hash shipped=story.props.shipped delivered=story.props.delivered}}
        style="margin-top: 12px; padding: 8px; min-height: 1.5em; border: 1px dashed #64748b"
      />
    {{else}}
      <SwitchyardAnnouncer
        @machine={{order}}
        @messages={{hash shipped=story.props.shipped delivered=story.props.delivered}}
      />
    {{/if}}
  {{/let}}
</template>
