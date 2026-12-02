// Text editor machine: the words and the wiring that the model does not carry.
import { defineDesign } from '@switchyard-ts/cli/design'
import { TextEditorMachine } from './machine'

/** The text that a tour selects, and the element in `ui.html` that holds it. */
const SAMPLE = 'quiet harbor'

/** The value of a text field in the UI. A tour has no UI, thus it gets the sample value. */
const field = (root: HTMLElement | undefined, name: string, sample: string): string =>
  root?.querySelector<HTMLInputElement>(`[data-ed="${name}"]`)?.value ?? sample

export default defineDesign<TextEditorMachine>({
  title: 'Text editor machine',
  summary:
    'A rich text editor with five parts that change independently: the mode, the selection, ' +
    'the popover, the find bar and the save. The app does the work and sends the result.',
  status: 'Draft',
  owner: 'Switchyard',
  changelog: [{ date: '2026-12-01', author: 'Switchyard', change: 'First draft.' }],
  machine: TextEditorMachine,
  links: [],
  inputs: {
    canEdit: { label: 'Can edit', value: true, sends: 'permissionChanged' },
  },
  create: input => new TextEditorMachine({ canEdit: () => input.canEdit as boolean }),
  events: {
    Text: {
      placeCaret: { say: 'A click in the text' },
      selectText: {
        say: 'A drag across some words',
        args: ctx => [(ctx.store.text as string | undefined) ?? SAMPLE],
      },
      typeText: { say: 'A key that changes the text' },
      copySelection: { say: 'Copy on the format toolbar' },
      leaveEditor: { say: 'A click outside the page' },
    },
    'Format toolbar': {
      toggleBold: { say: 'Bold on the format toolbar' },
      openLink: { say: 'Link on the format toolbar' },
    },
    'Link dialog': {
      setUrl: {
        say: 'A change to the address field',
        args: ctx => [field(ctx.root, 'url', 'https://example.org/tides')],
        via: ['typeUrl', 'clearUrl'],
      },
      applyLink: { say: 'Apply in the link dialog' },
      cancelLink: { say: 'Cancel in the link dialog' },
    },
    'Find bar': {
      openFind: { say: 'Find on the top bar' },
      findNext: {
        say: 'Next in the find bar',
        args: ctx => [field(ctx.root, 'query', 'harbor')],
      },
      showReplace: { say: 'Replace in the find bar' },
      hideReplace: { say: 'Replace in the find bar, a second time' },
      replaceAll: {
        say: 'Replace all in the find bar',
        args: ctx => [field(ctx.root, 'query', 'harbor'), field(ctx.root, 'replacement', 'port')],
      },
      closeFind: { say: 'The close button of the find bar' },
    },
    Keyboard: {
      pressEscape: { say: 'The Escape key' },
    },
    Mode: {
      showPreview: { say: 'Preview on the top bar' },
      showEditor: { say: 'Edit on the top bar' },
      permissionChanged: { say: 'The owner changes the permission of the user' },
    },
    Save: {
      saveNow: { say: 'Save on the top bar' },
      retrySave: { say: 'Try again in the status bar' },
    },
    API: {
      saved: { say: 'The API saved the document' },
      saveFailed: { say: 'The API did not save the document' },
    },
    Internal: {
      documentChanged: { say: 'The machine sends this event after each change to the text' },
    },
  },
  actions: {
    copyText: 'The app puts the selected text on the clipboard.',
    applyFormat: 'The app makes the selected text bold, or removes the bold format.',
    insertLink: 'The app makes the selected text a link to the address.',
    findInDocument: 'The app shows the next match and moves the view to it.',
    replaceMatches: 'The app replaces each match with the new text.',
    saveDocument: 'The app sends the document to the API. It sends saved or saveFailed.',
  },
  reasons: {
    'pressEscape@popover.link':
      'Escape closes the top layer only. The link dialog is the top layer, and the format toolbar shows again.',
    'pressEscape@popover.toolbar':
      'Escape closes the top layer only. The format toolbar is the top layer. The find bar stays open.',
    'pressEscape@find.open': 'Escape closes the find bar only when no popover is open above it.',
    'pressEscape@selection.range':
      'When no layer is open, Escape removes the selection and keeps the caret.',
    'saved@save.saving.stale':
      'The API saved an old copy. The text changed after the save started, thus the document is not clean.',
    'documentChanged@save.saving.current':
      'The text changes while the API saves. The machine keeps this in memory for the result.',
    'showPreview@find.open.replacing': 'A reader cannot replace text. The find bar stays open.',
    'showPreview@popover.toolbar': 'A reader cannot format text. The format toolbar closes.',
    'showPreview@popover.link': 'A reader cannot add a link. The link dialog closes.',
    'permissionChanged@find.open.replacing':
      'A user who cannot edit cannot replace text. The find bar stays open.',
    'permissionChanged@popover.toolbar':
      'A user who cannot edit cannot format text. The format toolbar closes.',
    'permissionChanged@popover.link':
      'A user who cannot edit cannot add a link. The link dialog closes.',
  },
  watch: {
    'Selected text': m => m.selectedText || 'none',
    'Link address': m => m.linkUrl || 'none',
    'Save status': m =>
      m.save.isClean
        ? 'All changes are saved'
        : m.save.isDirty
          ? 'Changes are not saved'
          : m.save.isFailed
            ? 'The save failed'
            : 'Saving…',
    'Can edit': m => (m.canEdit ? 'yes' : 'no'),
  },
  keys: { Escape: 'pressEscape' },
  tours: [
    {
      name: 'Write, format, link and save',
      steps: [
        {
          say: 'The document is open. The editor has no focus and nothing waits for a save.',
          expect: { mode: 'editing', selection: 'none', popover: 'closed', save: 'clean' },
        },
        {
          say: 'Click in the text. The caret shows.',
          send: 'placeCaret',
          expect: { selection: 'caret' },
        },
        {
          say: 'Type a word. The document has changes that are not saved.',
          send: 'typeText',
          expect: { save: 'dirty' },
        },
        {
          say: 'Drag across two words. The format toolbar opens above them.',
          send: 'selectText',
          args: [SAMPLE],
          expect: { selection: 'range', popover: 'toolbar' },
        },
        {
          say: 'Click Bold. The app formats the words. The toolbar stays open.',
          send: 'toggleBold',
          expect: { popover: 'toolbar', save: 'dirty' },
          emits: ['applyFormat'],
        },
        {
          say: 'Click Link. The link dialog replaces the toolbar. Apply is off: there is no address.',
          send: 'openLink',
          expect: { popover: 'link', 'popover.link': 'empty' },
        },
        {
          say: 'Type an address. Apply is on.',
          send: 'setUrl',
          args: ['https://example.org/tides'],
          expect: { 'popover.link': 'ready' },
        },
        {
          say: 'Click Apply. The app adds the link and the dialog closes. The words stay selected.',
          send: 'applyLink',
          expect: { popover: 'closed', selection: 'range' },
          emits: ['insertLink'],
        },
        {
          say: 'Click Save. The machine emits saveDocument and the app calls the API.',
          send: 'saveNow',
          expect: { save: 'saving' },
          emits: ['saveDocument'],
        },
        {
          say: 'The API saved the document.',
          send: 'saved',
          expect: { save: 'clean' },
        },
      ],
    },
    {
      name: 'A failed save, then a retry',
      steps: [
        { say: 'Click in the text.', send: 'placeCaret', expect: { selection: 'caret' } },
        { say: 'Type a word.', send: 'typeText', expect: { save: 'dirty' } },
        {
          say: 'Click Save.',
          send: 'saveNow',
          expect: { save: 'saving', 'save.saving': 'current' },
          emits: ['saveDocument'],
        },
        {
          say: 'The save failed. The status bar shows the error and Try again.',
          send: 'saveFailed',
          expect: { save: 'failed' },
        },
        {
          say: 'Type more text. The error stays: the document is still not saved.',
          send: 'typeText',
          expect: { save: 'failed' },
        },
        {
          say: 'Click Try again. The app sends the newest text.',
          send: 'retrySave',
          expect: { save: 'saving', 'save.saving': 'current' },
          emits: ['saveDocument'],
        },
        {
          say: 'Type a word before the API answers. The copy that the API has is now old.',
          send: 'typeText',
          expect: { 'save.saving': 'stale' },
        },
        {
          say: 'The API saved the old copy. The document still has changes that are not saved.',
          send: 'saved',
          expect: { save: 'dirty' },
        },
        {
          say: 'Click Save again.',
          send: 'saveNow',
          expect: { 'save.saving': 'current' },
          emits: ['saveDocument'],
        },
        { say: 'The API saved the document.', send: 'saved', expect: { save: 'clean' } },
      ],
    },
    {
      name: 'Escape closes the top layer only',
      steps: [
        { say: 'Open the find bar.', send: 'openFind', expect: { find: 'open' } },
        {
          say: 'Select two words. The format toolbar opens.',
          send: 'selectText',
          args: [SAMPLE],
          expect: { popover: 'toolbar' },
        },
        {
          say: 'Click Link. Three layers are open.',
          send: 'openLink',
          expect: { popover: 'link' },
        },
        {
          say: 'Press Escape. Only the link dialog closes. The toolbar shows again.',
          send: 'pressEscape',
          expect: { popover: 'toolbar', find: 'open', selection: 'range' },
        },
        {
          say: 'Press Escape again. The toolbar closes. The find bar stays.',
          send: 'pressEscape',
          expect: { popover: 'closed', find: 'open', selection: 'range' },
        },
        {
          say: 'Press Escape again. The find bar closes. The words stay selected.',
          send: 'pressEscape',
          expect: { find: 'closed', selection: 'range' },
        },
        {
          say: 'Press Escape again. No layer is open, thus the selection goes and the caret stays.',
          send: 'pressEscape',
          expect: { selection: 'caret' },
        },
        {
          say: 'Press Escape one more time. Nothing changes.',
          send: 'pressEscape',
          expect: { selection: 'caret', popover: 'closed', find: 'closed' },
        },
      ],
    },
    {
      name: 'Find and replace',
      steps: [
        {
          say: 'Click Find. The find bar opens with the search field only.',
          send: 'openFind',
          expect: { find: 'open', 'find.open': 'searching' },
        },
        {
          say: 'Click Next. The app shows the next match.',
          send: 'findNext',
          args: ['harbor'],
          expect: { 'find.open': 'searching' },
          emits: ['findInDocument'],
        },
        {
          say: 'Click Replace. The replace row shows.',
          send: 'showReplace',
          expect: { 'find.open': 'replacing' },
        },
        {
          say: 'Click Replace all. The app changes each match, and the document is not saved.',
          send: 'replaceAll',
          args: ['harbor', 'port'],
          expect: { 'find.open': 'replacing', save: 'dirty' },
          emits: ['replaceMatches'],
        },
        {
          say: 'Click Preview. The replace row goes. The search field stays.',
          send: 'showPreview',
          expect: { mode: 'preview', 'find.open': 'searching' },
        },
        {
          say: 'Close the find bar.',
          send: 'closeFind',
          expect: { find: 'closed' },
        },
      ],
    },
    {
      name: 'A user who cannot edit',
      steps: [
        {
          say: 'Select two words. The format toolbar opens.',
          send: 'selectText',
          args: [SAMPLE],
          expect: { popover: 'toolbar' },
        },
        {
          say: 'Click Bold. The document has a change.',
          send: 'toggleBold',
          expect: { save: 'dirty' },
        },
        {
          say: 'The owner removes the permission. The editor goes to preview and the toolbar closes.',
          input: { canEdit: false },
          send: 'permissionChanged',
          expect: { mode: 'preview', popover: 'closed', selection: 'range' },
        },
        {
          say: 'Select the words again. A reader gets no format toolbar.',
          send: 'selectText',
          args: [SAMPLE],
          expect: { selection: 'range', popover: 'closed' },
        },
        {
          say: 'Click Copy. A reader can copy the words.',
          send: 'copySelection',
          expect: { selection: 'range' },
          emits: ['copyText'],
        },
        {
          say: 'Type a key. Nothing changes: the text is read-only.',
          send: 'typeText',
          expect: { selection: 'range', save: 'dirty' },
        },
        {
          say: 'Click Edit. The guard canEdit stops the transition.',
          send: 'showEditor',
          expect: { mode: 'preview' },
        },
        {
          say: 'Click Save. The guard canEdit stops this transition too.',
          send: 'saveNow',
          expect: { save: 'dirty' },
        },
        {
          say: 'The owner gives the permission back. Nothing moves until the user clicks Edit.',
          input: { canEdit: true },
          send: 'permissionChanged',
          expect: { mode: 'preview' },
        },
        { say: 'Click Edit.', send: 'showEditor', expect: { mode: 'editing' } },
        {
          say: 'Click Save. The change from before the preview goes to the API.',
          send: 'saveNow',
          expect: { save: 'saving' },
          emits: ['saveDocument'],
        },
      ],
    },
  ],
  setup: ctx => {
    const page = ctx.root.querySelector<HTMLElement>('[data-ed="page"]')!
    const canvas = ctx.root.querySelector<HTMLElement>('[data-ed="canvas"]')!
    // A drag across the text selects it. A click puts the caret there.
    // shortcut: a selection made with the keyboard sends no event; add `selectionchange` for that.
    page.addEventListener('mouseup', () => {
      const selection = getSelection()
      if (selection && !selection.isCollapsed && page.contains(selection.anchorNode)) {
        ctx.store.range = selection.getRangeAt(0).cloneRange()
        ctx.store.text = selection.toString()
        ctx.send('selectText', ctx.store.text)
      } else ctx.send('placeCaret')
    })
    canvas.addEventListener('click', e => {
      if (e.target === canvas) ctx.send('leaveEditor')
    })
  },
  draw: ctx => {
    const q = (name: string) => ctx.root.querySelector<HTMLElement>(`[data-ed="${name}"]`)!
    const m = ctx.machine
    q('page').contentEditable = String(m.mode.isEditing)

    // The selected words: the range of the last drag, or the sample words in a tour.
    let range = ctx.store.range as Range | undefined
    if (!range) {
      range = document.createRange()
      range.selectNodeContents(q('sample'))
    }
    if (m.selection.isRange) CSS.highlights?.set('ed-selection', new Highlight(range))
    else CSS.highlights?.delete('ed-selection')

    // The popovers go adjacent to the selected words: the toolbar above, the link dialog below.
    const words = range.getBoundingClientRect()
    const canvas = q('canvas').getBoundingClientRect()
    for (const [name, above] of [
      ['tools', true],
      ['link', false],
    ] as const) {
      const pop = q(name)
      if (pop.hidden) continue
      const left = words.left - canvas.left + (words.width - pop.offsetWidth) / 2
      const top = above
        ? words.top - canvas.top - pop.offsetHeight - 8
        : words.bottom - canvas.top + 8
      pop.style.left = `${Math.max(8, Math.min(left, canvas.width - pop.offsetWidth - 8))}px`
      pop.style.top = `${Math.max(8, top)}px`
    }
    const url = q('url') as HTMLInputElement
    if (url.value !== m.linkUrl) url.value = m.linkUrl
  },
})
