import { on } from '@ember/modifier'
import { Button } from '@ember-joinery/ember'
import { send } from '@switchyard-ts/ember'
import type OrderController from 'test-app/controllers/order'

<template>
  <section data-test-order>
    <p data-test-step>{{@controller.order.state.label}}</p>
    <Button type="button" data-test-ship {{on "click" (send @controller.order "ship")}}>Ship</Button>
  </section>
</template> satisfies import('@ember/component/template-only').TOC<{ Args: { controller: OrderController } }>
