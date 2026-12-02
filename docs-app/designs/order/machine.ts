// Order machine: the Switchyard model. Each state value and each event method has a JSDoc line:
// the page shows it as the note of the state and the reason of the transition.
//
// Each event changes one region. A region that must follow a different region uses `@always`
// with a guard, so the body of each event runs one time and emits its work one time.
import { is } from '@real-enums/core'
import { Machine, State, always, region, transition } from '@switchyard-ts/core'

/** The order as the customer sees it. */
export class OrderStatus extends State {
  declare private readonly brand: never
  /** The customer has a basket. The server keeps no stock and charges nothing. */
  static Open = OrderStatus.of('open')
  /** The customer placed the order. The payment and the warehouse do their work. */
  static Placed = OrderStatus.of('placed')
  /** The order is cancelled. No parcel leaves the warehouse and the card pays nothing. */
  static Cancelled = OrderStatus.of('cancelled')
  /** The parcel is delivered. A return or a refund is still possible. */
  static Completed = OrderStatus.of('completed')

  @is() accessor isPlaced!: boolean
  @is() accessor isCancelled!: boolean
}

/** The refund of a captured payment. */
export class Refund extends State {
  declare private readonly brand: never
  /** The server asked the provider to return the money. The answer is not here yet. */
  static Requested = Refund.of('requested')
  /** The provider returned the money to the card. This is the end of the payment. */
  static Refunded = Refund.of('refunded')
  /** The provider did not return the money. Staff can try the refund again. */
  static Failed = Refund.of('failed')
}

/** The money: the hold on the card, the capture and the refund. */
export class Payment extends State<Refund> {
  declare private readonly brand: never
  /** The order is not placed. The server did not speak to the payment provider. */
  static Unpaid = Payment.of('unpaid')
  /** The server asked the provider for a hold on the card. The answer is not here yet. */
  static Authorizing = Payment.of('authorizing')
  /** The provider declined the card. The customer can try the card again. */
  static Declined = Payment.of('declined')
  /** The card has a hold for the total. The server takes the money when the parcel ships. */
  static Authorized = Payment.of('authorized')
  /** The provider took the money. Staff can refund it. */
  static Captured = Payment.of('captured')
  /** Staff started a refund. The child state shows how far the refund is. */
  static Refund = Payment.of('refund', { children: Refund })
  /** The order was cancelled before the capture. The card has no hold and paid nothing. */
  static Voided = Payment.of('voided')

  @is() accessor isAuthorized!: boolean
  @is() accessor isCaptured!: boolean
}

/** The parcel: the work of the warehouse and the carrier. */
export class Fulfilment extends State {
  declare private readonly brand: never
  /** The warehouse did not start. It waits for a hold on the card. */
  static Pending = Fulfilment.of('pending')
  /** The warehouse picks and packs the items. The customer can still cancel. */
  static Picking = Fulfilment.of('picking')
  /** The carrier has the parcel. The customer cannot cancel the order now. */
  static Shipped = Fulfilment.of('shipped')
  /** The customer has the parcel. */
  static Delivered = Fulfilment.of('delivered')
  /** The customer sent the parcel back and the warehouse received it. */
  static Returned = Fulfilment.of('returned')
  /** The order was cancelled before the parcel shipped. The warehouse does no more work. */
  static Cancelled = Fulfilment.of('cancelled')

  @is() accessor isPending!: boolean
  @is() accessor isPicking!: boolean
  @is() accessor isDelivered!: boolean
  @is() accessor isReturned!: boolean
}

/** What the machine reads from outside. */
export interface OrderInputs {
  /** The signed-in user is a member of staff. */
  isStaff(): boolean
}

/**
 * An order with a card payment and a warehouse. The machine emits the work of the server
 * (`chargeCard`, `refundPayment`, `sendReceipt`). The payment provider and the warehouse send
 * each result as an event.
 *
 * The machine keeps only durable state: the server stores one column for each region. The
 * confirm step before a cancel or a refund is UI state. It is not in the machine.
 */
export class OrderMachine extends Machine<{
  order: OrderStatus
  payment: Payment
  fulfilment: Fulfilment
}> {
  @region(OrderStatus) accessor order!: OrderStatus
  @region(Payment) accessor payment!: Payment
  @region(Fulfilment) accessor fulfilment!: Fulfilment
  #inputs: OrderInputs

  // The default inputs let the server make the machine with no arguments, as `fromRow` does.
  constructor(inputs: OrderInputs = { isStaff: () => false }) {
    super()
    this.#inputs = inputs
  }

  // ------------------------------------------------------------------ guards

  /** The signed-in user is a member of staff. */
  get isStaff(): boolean {
    return this.#inputs.isStaff()
  }

  /** The order is placed and not cancelled or complete. */
  get orderPlaced(): boolean {
    return this.order.isPlaced
  }

  /** The order is cancelled. */
  get orderCancelled(): boolean {
    return this.order.isCancelled
  }

  /** The card has a hold, so the warehouse can start. */
  get cardOnHold(): boolean {
    return this.payment.isAuthorized
  }

  /** The customer has the parcel. */
  get parcelDelivered(): boolean {
    return this.fulfilment.isDelivered
  }

  /** Cancel only before the parcel ships: the order is placed and the parcel is in the warehouse. */
  get canCancel(): boolean {
    return this.order.isPlaced && (this.fulfilment.isPending || this.fulfilment.isPicking)
  }

  /** Refund only after the capture, and only by staff. A failed refund can run again. */
  get canRefund(): boolean {
    return this.isStaff && (this.payment.isCaptured || this.matches(Refund.Failed))
  }

  // ------------------------------------------------------------------ the customer

  /** The customer places the order: the server holds the stock, and the payment starts. */
  @transition({ from: OrderStatus.Open, to: OrderStatus.Placed })
  placeOrder() {
    this.emit(this.reserveStock)
  }

  /** The customer tries the declined card again. A cancelled order takes no payment. */
  @transition({
    from: Payment.Declined,
    to: Payment.Authorizing,
    guard: (m: OrderMachine) => m.orderPlaced,
  })
  retryPayment() {
    this.emit(this.chargeCard)
  }

  /** The customer cancels the order. This is possible only before the parcel ships. */
  @transition({
    from: OrderStatus.Placed,
    to: OrderStatus.Cancelled,
    guard: (m: OrderMachine) => m.canCancel,
  })
  cancelOrder() {
    this.emit(this.sendCancelNotice)
  }

  // ------------------------------------------------------------------ staff

  /** Staff refund the payment: the server asks the provider to return the money. */
  @transition({
    from: [Payment.Captured, Refund.Failed],
    to: Refund.Requested,
    guard: (m: OrderMachine) => m.canRefund,
  })
  startRefund() {
    this.emit(this.refundPayment)
  }

  // ------------------------------------------------------------------ the payment provider

  /** The provider put a hold on the card. The server sends the order to the warehouse. */
  @transition({ from: Payment.Authorizing, to: Payment.Authorized })
  paymentAuthorized() {
    this.emit(this.startPicking)
  }

  /** The provider declined the card. The customer gets an email and can try again. */
  @transition({ from: Payment.Authorizing, to: Payment.Declined })
  paymentDeclined() {
    this.emit(this.sendDeclineNotice)
  }

  /** The provider took the money. The customer gets a receipt. */
  @transition({ from: Payment.Authorized, to: Payment.Captured })
  paymentCaptured() {
    this.emit(this.sendReceipt)
  }

  /** The provider returned the money. The customer gets an email. */
  @transition({ from: Refund.Requested, to: Refund.Refunded })
  paymentRefunded() {
    this.emit(this.sendRefundNotice)
  }

  /** The provider did not return the money. Staff can try the refund again. */
  @transition({ from: Refund.Requested, to: Refund.Failed })
  refundFailed() {}

  // ------------------------------------------------------------------ the warehouse

  /** The warehouse starts to pick the items. It starts only when the card has a hold. */
  @transition({
    from: Fulfilment.Pending,
    to: Fulfilment.Picking,
    guard: (m: OrderMachine) => m.cardOnHold,
  })
  pickStarted() {}

  /** The parcel leaves the warehouse. The server takes the money and sends the parcel number. */
  @transition({ from: Fulfilment.Picking, to: Fulfilment.Shipped })
  orderShipped() {
    this.emit(this.capturePayment)
    this.emit(this.sendShippingNotice)
  }

  /** The carrier delivered the parcel. */
  @transition({ from: Fulfilment.Shipped, to: Fulfilment.Delivered })
  orderDelivered() {}

  /** The warehouse received the parcel again. The items go into the stock count. */
  @transition({ from: Fulfilment.Delivered, to: Fulfilment.Returned })
  returnReceived() {
    this.emit(this.restockItems)
  }

  // ------------------------------------------------------------------ regions that follow the order

  /** The order is placed, so the payment starts. */
  @always({
    from: Payment.Unpaid,
    to: Payment.Authorizing,
    guard: (m: OrderMachine) => m.orderPlaced,
  })
  authorizePayment() {
    this.emit(this.chargeCard)
  }

  /** The order is cancelled, so the server removes the hold from the card. */
  @always({
    from: [Payment.Authorizing, Payment.Authorized],
    to: Payment.Voided,
    guard: (m: OrderMachine) => m.orderCancelled,
  })
  voidHold() {
    this.emit(this.voidPayment)
  }

  /** The order is cancelled, so the warehouse stops. */
  @always({
    from: [Fulfilment.Pending, Fulfilment.Picking],
    to: Fulfilment.Cancelled,
    guard: (m: OrderMachine) => m.orderCancelled,
  })
  stopFulfilment() {
    this.emit(this.releaseStock)
  }

  /** The parcel is delivered, so the order is complete. */
  @always({
    from: OrderStatus.Placed,
    to: OrderStatus.Completed,
    guard: (m: OrderMachine) => m.parcelDelivered,
  })
  completeOrder() {}

  // ------------------------------------------------------------------ emitted events

  reserveStock() {}
  chargeCard() {}
  sendDeclineNotice() {}
  startPicking() {}
  capturePayment() {}
  sendShippingNotice() {}
  sendReceipt() {}
  sendCancelNotice() {}
  voidPayment() {}
  releaseStock() {}
  refundPayment() {}
  sendRefundNotice() {}
  restockItems() {}
}
