// {{TITLE}}: the Switchyard model. Each state value and each event method has a JSDoc line: the
// page shows it as the note of the state and the reason of the transition. Replace this example.
import { Machine, State, region, transition } from '@switchyard-ts/core'

/** The save of a form. */
export class Save extends State {
  declare private readonly brand: never
  /** Nothing is saving. The form can be edited. */
  static Idle = Save.of('idle')
  /** The API saves the form. The Save button is off. */
  static Saving = Save.of('saving')
  /** The save failed. The error shows until the next try. */
  static Failed = Save.of('failed')
}

/** What the machine reads from outside. */
export interface ExampleInputs {
  /** The user can edit the form. */
  canEdit(): boolean
}

/** {{TITLE}}. It emits `saveForm`; the app calls the API and sends `saved` or `failed`. */
export class ExampleMachine extends Machine<{ save: Save }> {
  // In an Ember app (legacy decorators, `--legacy`): `@region(Save) declare save: Save`.
  @region(Save) accessor save!: Save
  #inputs: ExampleInputs

  constructor(inputs: ExampleInputs) {
    super()
    this.#inputs = inputs
    this.start()
  }

  /** The user can edit the form. */
  get canEdit(): boolean {
    return this.#inputs.canEdit()
  }

  /** Save: the API saves the form. Only a user who can edit can save. */
  @transition({
    from: [Save.Idle, Save.Failed],
    to: Save.Saving,
    guard: (m: ExampleMachine) => m.canEdit,
  })
  submit() {
    this.emit(this.saveForm)
  }

  /** The API saved the form. */
  @transition({ from: Save.Saving, to: Save.Idle })
  saved() {}

  /** The save failed: the error shows, and the user can try again. */
  @transition({ from: Save.Saving, to: Save.Failed })
  failed() {}

  // Emitted events.
  saveForm() {}
}
