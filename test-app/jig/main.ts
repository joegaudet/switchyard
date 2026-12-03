import compatModules from '@embroider/virtual/compat-modules'
import { startJig } from '@jig-ts/ember'
import App from 'test-app/app'
import config from 'test-app/config/environment'

void startJig({
  App,
  config,
  modules: compatModules,
  title: 'Switchyard',
  stories: import.meta.glob('../tests/stories/**/*.story.gts', { eager: true }),
  docs: import.meta.glob('../tests/stories/**/*.docs.md', { eager: true }),
  start: 'Switchyard/Introduction',
})
