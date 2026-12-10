import { defineIndex, defineScribe } from '@scribe-ts/core'
import { local } from '@scribe-ts/local'

export interface Person {
  id: string
  name: string
  field: string
}

const PEOPLE: Person[] = [
  { id: 'ada', name: 'Ada Lovelace', field: 'Mathematics' },
  { id: 'alan', name: 'Alan Turing', field: 'Mathematics' },
  { id: 'grace', name: 'Grace Hopper', field: 'Compilers' },
  { id: 'edsger', name: 'Edsger Dijkstra', field: 'Algorithms' },
  { id: 'barbara', name: 'Barbara Liskov', field: 'Programming languages' },
]

export const people = defineIndex<Person>()({
  name: 'people',
  searchable: ['name', 'field'],
  facets: ['field'],
})

// An in-browser index: the search needs no server.
export const scribe = defineScribe({
  people: local({ engine: 'minisearch', indexes: { people: { schema: people, docs: PEOPLE } } }),
})
