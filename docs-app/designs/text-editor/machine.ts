// Text editor machine: the Switchyard model. Each state value and each event method has a JSDoc
// line: the page shows it as the note of the state and the reason of the transition.
import { is } from '@real-enums/core'
import { Machine, State, region, transition } from '@switchyard-ts/core'

/** The mode of the editor: the user changes the text, or only reads it. */
export class Mode extends State {
  declare private readonly brand: never
  /** The user can change the text. */
  static Editing = Mode.of('editing')
  /** The text is read-only. The user can select, copy and find. */
  static Preview = Mode.of('preview')

  @is() accessor isEditing!: boolean
}

/** The selection in the text. */
export class Selection extends State {
  declare private readonly brand: never
  /** The editor has no focus. There is no caret. */
  static None = Selection.of('none')
  /** The caret is between two characters. No text is selected. */
  static Caret = Selection.of('caret')
  /** Some text is selected. */
  static Range = Selection.of('range')

  @is() accessor isNone!: boolean
  @is() accessor isRange!: boolean
}

/** The address field of the link dialog. */
export class LinkForm extends State {
  declare private readonly brand: never
  /** The address field is empty. Apply is off. */
  static Empty = LinkForm.of('empty')
  /** The address field has text. Apply is on. */
  static Ready = LinkForm.of('ready')
}

/** The popover adjacent to the selected text. Only one popover shows at a time. */
export class Popover extends State<LinkForm> {
  declare private readonly brand: never
  /** No popover shows. */
  static Closed = Popover.of('closed')
  /** The format toolbar shows above the selected text. */
  static Toolbar = Popover.of('toolbar')
  /** The link dialog shows below the selected text. It replaces the format toolbar. */
  static Link = Popover.of('link', { children: LinkForm })

  @is() accessor isClosed!: boolean
}

/** The rows of the find bar. */
export class FindRows extends State {
  declare private readonly brand: never
  /** Only the search field shows. */
  static Searching = FindRows.of('searching')
  /** The search field and the replace row show. */
  static Replacing = FindRows.of('replacing')
}

/** The find bar, below the top bar. */
export class Find extends State<FindRows> {
  declare private readonly brand: never
  /** The find bar is hidden. */
  static Closed = Find.of('closed')
  /** The find bar shows. */
  static Open = Find.of('open', { children: FindRows })

  @is() accessor isClosed!: boolean
}

/** The copy of the document that the API has, while it saves. */
export class SaveCopy extends State {
  declare private readonly brand: never
  /** The API has the newest text. */
  static Current = SaveCopy.of('current')
  /** The text changed after the save started. The API has an old copy. */
  static Stale = SaveCopy.of('stale')
}

/** The save of the document. */
export class Save extends State<SaveCopy> {
  declare private readonly brand: never
  /** The API has each change. */
  static Clean = Save.of('clean')
  /** The document has changes that the API does not have. */
  static Dirty = Save.of('dirty')
  /** The API saves the document. The user can continue to write. */
  static Saving = Save.of('saving', { children: SaveCopy })
  /** The save failed. The error shows until the user tries again. */
  static Failed = Save.of('failed')

  @is() accessor isClean!: boolean
  @is() accessor isDirty!: boolean
  @is() accessor isFailed!: boolean
}

/** What the machine reads from outside. */
export interface TextEditorInputs {
  /** The user has the permission to change the document. */
  canEdit(): boolean
}

type Regions = { mode: Mode; selection: Selection; popover: Popover; find: Find; save: Save }

/**
 * Text editor machine. It keeps the mode, the selection, the popover, the find bar and the
 * save. It emits the work; the app does the work and sends the result.
 */
export class TextEditorMachine extends Machine<Regions> {
  @region(Mode) accessor mode!: Mode
  @region(Selection) accessor selection!: Selection
  @region(Popover) accessor popover!: Popover
  @region(Find) accessor find!: Find
  @region(Save) accessor save!: Save
  #inputs: TextEditorInputs

  /** The text of the selection. */
  selectedText = ''
  /** The text of the address field in the link dialog. */
  linkUrl = ''

  constructor(inputs: TextEditorInputs) {
    super()
    this.#inputs = inputs
  }

  /** The user has the permission to change the document. */
  get canEdit(): boolean {
    return this.#inputs.canEdit()
  }

  /** The user does not have the permission to change the document. */
  get isReadOnly(): boolean {
    return !this.canEdit
  }

  /** The editor is in the editing mode. */
  get isEditing(): boolean {
    return this.mode.isEditing
  }

  /** The editor is in the editing mode and the text has a caret or a selection. */
  get canType(): boolean {
    return this.isEditing && !this.selection.isNone
  }

  /** No popover shows. */
  get popoverClosed(): boolean {
    return this.popover.isClosed
  }

  /** No popover and no find bar shows. */
  get nothingOpen(): boolean {
    return this.popover.isClosed && this.find.isClosed
  }

  // ------------------------------------------------------------------ the text

  /** A click in the text puts the caret there. A popover closes: its selection is gone. */
  @transition({ from: [Selection.None, Selection.Caret, Selection.Range], to: Selection.Caret })
  @transition({ from: [Popover.Toolbar, Popover.Link], to: Popover.Closed })
  placeCaret() {
    this.selectedText = ''
  }

  /** A drag selects text. In the editing mode, the format toolbar opens for the selection. */
  @transition({ from: [Selection.None, Selection.Caret, Selection.Range], to: Selection.Range })
  @transition({
    from: Popover.Closed,
    to: Popover.Toolbar,
    guard: (m: TextEditorMachine) => m.isEditing,
  })
  selectText(text: string) {
    this.selectedText = text
  }

  /** New text replaces the selection. The format toolbar closes and the document changes. */
  @transition({ from: Selection.Caret, guard: (m: TextEditorMachine) => m.canType })
  @transition({
    from: Selection.Range,
    to: Selection.Caret,
    guard: (m: TextEditorMachine) => m.canType,
  })
  @transition({
    from: [Popover.Toolbar, Popover.Link],
    to: Popover.Closed,
    guard: (m: TextEditorMachine) => m.canType,
  })
  typeText() {
    this.selectedText = ''
    this.documentChanged()
  }

  /** The app copies the selected text. This is possible in the two modes. */
  @transition({ from: Selection.Range })
  copySelection() {
    this.emit(this.copyText, { text: this.selectedText })
  }

  /** A click outside the page removes the focus. The caret, the selection and the popover go. */
  @transition({ from: [Selection.Caret, Selection.Range], to: Selection.None })
  @transition({ from: [Popover.Toolbar, Popover.Link], to: Popover.Closed })
  leaveEditor() {
    this.selectedText = ''
  }

  // ------------------------------------------------------------------ the format toolbar

  /** The app changes the bold format of the selected text. The toolbar stays for more changes. */
  @transition({ from: Popover.Toolbar })
  toggleBold() {
    this.emit(this.applyFormat, { format: 'bold' })
    this.documentChanged()
  }

  /** The link dialog replaces the format toolbar. The address field starts empty. */
  @transition({ from: Popover.Toolbar, to: Popover.Link })
  openLink() {
    this.linkUrl = ''
  }

  // ------------------------------------------------------------------ the link dialog

  /** The address field changed. An address with text permits Apply; an empty address does not. */
  setUrl(url: string) {
    this.linkUrl = url
    if (url.trim()) this.typeUrl()
    else this.clearUrl()
  }

  /** The address field has text. Apply is on. */
  @transition({ from: LinkForm.Empty, to: LinkForm.Ready })
  typeUrl() {}

  /** The address field is empty again. Apply is off. */
  @transition({ from: LinkForm.Ready, to: LinkForm.Empty })
  clearUrl() {}

  /** The app adds the link to the selected text. The dialog closes and the document changes. */
  @transition({ from: LinkForm.Ready, to: Popover.Closed })
  applyLink() {
    this.emit(this.insertLink, { url: this.linkUrl })
    this.documentChanged()
  }

  /** The user does not add a link. The format toolbar shows again. */
  @transition({ from: Popover.Link, to: Popover.Toolbar })
  cancelLink() {}

  // ------------------------------------------------------------------ the find bar

  /** The find bar opens with the search field only. This is possible in the two modes. */
  @transition({ from: Find.Closed, to: Find.Open })
  openFind() {}

  /** The app shows the next match of the search text. */
  @transition({ from: Find.Open })
  findNext(query: string) {
    this.emit(this.findInDocument, { query })
  }

  /** The replace row shows. Only the editing mode permits a replacement. */
  @transition({
    from: FindRows.Searching,
    to: FindRows.Replacing,
    guard: (m: TextEditorMachine) => m.isEditing,
  })
  showReplace() {}

  /** The replace row goes. The search field stays. */
  @transition({ from: FindRows.Replacing, to: FindRows.Searching })
  hideReplace() {}

  /** The app replaces each match. The document changes. */
  @transition({ from: FindRows.Replacing })
  replaceAll(query: string, replacement: string) {
    this.emit(this.replaceMatches, { query, replacement })
    this.documentChanged()
  }

  /** The find bar closes. */
  @transition({ from: Find.Open, to: Find.Closed })
  closeFind() {}

  // ------------------------------------------------------------------ the keyboard

  /** Escape closes the top layer only: the link dialog, the toolbar, the find bar, the selection. */
  @transition({ from: Popover.Link, to: Popover.Toolbar })
  @transition({ from: Popover.Toolbar, to: Popover.Closed })
  @transition({
    from: Find.Open,
    to: Find.Closed,
    guard: (m: TextEditorMachine) => m.popoverClosed,
  })
  @transition({
    from: Selection.Range,
    to: Selection.Caret,
    guard: (m: TextEditorMachine) => m.nothingOpen,
  })
  pressEscape() {}

  // ------------------------------------------------------------------ the mode

  /** The user looks at the document as a reader. The text is read-only. */
  @transition({ from: Mode.Editing, to: Mode.Preview })
  @transition({ from: [Popover.Toolbar, Popover.Link], to: Popover.Closed })
  @transition({ from: FindRows.Replacing, to: FindRows.Searching })
  showPreview() {}

  /** The user changes the text again. Only a user who can edit can go to the editing mode. */
  @transition({
    from: Mode.Preview,
    to: Mode.Editing,
    guard: (m: TextEditorMachine) => m.canEdit,
  })
  showEditor() {}

  /** The permission of the user changed. A user who cannot edit goes to the preview. */
  @transition({
    from: Mode.Editing,
    to: Mode.Preview,
    guard: (m: TextEditorMachine) => m.isReadOnly,
  })
  @transition({
    from: [Popover.Toolbar, Popover.Link],
    to: Popover.Closed,
    guard: (m: TextEditorMachine) => m.isReadOnly,
  })
  @transition({
    from: FindRows.Replacing,
    to: FindRows.Searching,
    guard: (m: TextEditorMachine) => m.isReadOnly,
  })
  permissionChanged() {}

  // ------------------------------------------------------------------ the save

  /** The app sends the document to the API. Only a user who can edit can save. */
  @transition({ from: Save.Dirty, to: Save.Saving, guard: (m: TextEditorMachine) => m.canEdit })
  saveNow() {
    this.emit(this.saveDocument)
  }

  /** The user tries the failed save again. The app sends the newest text. */
  @transition({ from: Save.Failed, to: Save.Saving, guard: (m: TextEditorMachine) => m.canEdit })
  retrySave() {
    this.emit(this.saveDocument)
  }

  /** The API saved the newest text. The document is clean. */
  @transition({ from: SaveCopy.Current, to: Save.Clean })
  @transition({ from: SaveCopy.Stale, to: Save.Dirty })
  saved() {}

  /** The save failed. The error shows, and the user can try again. */
  @transition({ from: Save.Saving, to: Save.Failed })
  saveFailed() {}

  /**
   * The text changed, thus the document is not saved. The machine sends this event to itself
   * after each change. A failed save stays failed: the error must stay in view.
   */
  @transition({ from: Save.Clean, to: Save.Dirty })
  @transition({ from: SaveCopy.Current, to: SaveCopy.Stale })
  documentChanged() {}

  // Emitted events.
  copyText() {}
  applyFormat() {}
  insertLink() {}
  findInDocument() {}
  replaceMatches() {}
  saveDocument() {}
}
