// Every story as a test: it renders without an error.
import { jigStoryTests } from '@jig-ts/test'

jigStoryTests({ stories: import.meta.glob('./**/*.story.gts', { eager: true }) })
