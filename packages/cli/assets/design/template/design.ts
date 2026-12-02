// {{TITLE}}: the words and the wiring that the model does not carry.
import { defineDesign } from '@switchyard-ts/cli/design'
import { ExampleMachine } from './machine'

export default defineDesign<ExampleMachine>({
  title: '{{TITLE}}',
  summary: 'One or two sentences: what this machine keeps, and who sends it events.',
  status: 'Draft',
  owner: '{{OWNER}}',
  changelog: [{ date: '{{DATE}}', author: '{{OWNER}}', change: 'First draft.' }],
  machine: ExampleMachine,
  links: [],
  inputs: {
    canEdit: { label: 'Can edit', value: true },
  },
  create: input => new ExampleMachine({ canEdit: () => input.canEdit as boolean }),
  events: {
    Form: {
      submit: { say: 'Save on the form' },
    },
    API: {
      saved: { say: 'The API saved it' },
      failed: { say: 'The save failed' },
    },
  },
  actions: {
    saveForm: 'The app asks the API to save the form. It sends saved or failed.',
  },
  watch: {
    'Can edit': m => (m.canEdit ? 'yes' : 'no'),
  },
  keys: {},
  tours: [
    {
      name: 'A failed save, then a good one',
      steps: [
        {
          say: 'The form is open. Nothing is saving.',
          expect: { save: 'idle' },
        },
        {
          say: 'Click Save. The machine emits saveForm.',
          send: 'submit',
          expect: { save: 'saving' },
          emits: ['saveForm'],
        },
        {
          say: 'The save failed. The error shows.',
          send: 'failed',
          expect: { save: 'failed' },
        },
        {
          say: 'Click Save again.',
          send: 'submit',
          expect: { save: 'saving' },
        },
        {
          say: 'The API saved the form.',
          send: 'saved',
          expect: { save: 'idle' },
        },
      ],
    },
  ],
})
