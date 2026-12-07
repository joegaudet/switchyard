import Modifier, { type ArgsFor } from 'ember-modifier'
import { registerDestructor } from '@ember/destroyable'
import { service } from '@ember/service'
import type Owner from '@ember/owner'
import type RouterService from '@ember/routing/router-service'
import { anchors } from 'docs-app/guide-palette'

/**
 * Gives each h2 and h3 an id and a link to itself, and each code sample a copy button
 * (BRAND.md section 12). The guide uses hash routing, so a link is `#/states#history`: the router
 * ignores the second `#`, and a click scrolls to the heading.
 */
export function addPageTools(element: HTMLElement, url: string): void {
  const anchorOf = anchors()
  for (const heading of element.querySelectorAll<HTMLElement>('h2, h3')) {
    // The link has no text (CSS draws the #), so the text of the heading stays the same.
    const id = anchorOf(heading.textContent?.trim() ?? '')
    if (heading.querySelector(':scope > a.heading-anchor')) continue
    heading.id = id
    const link = document.createElement('a')
    link.className = 'heading-anchor'
    link.href = `#${url}#${id}`
    link.setAttribute('aria-label', `Link to “${heading.textContent?.trim()}”`)
    link.addEventListener('click', event => {
      event.preventDefault()
      history.replaceState(history.state, '', link.href)
      heading.scrollIntoView()
    })
    heading.append(link)
  }
  for (const pre of element.querySelectorAll<HTMLElement>('pre')) {
    if (pre.querySelector(':scope > button.copy')) continue
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'copy'
    button.setAttribute('aria-label', 'Copy code')
    button.textContent = 'Copy'
    button.addEventListener('click', () => {
      void navigator.clipboard.writeText(pre.querySelector('code')?.textContent ?? '').then(() => {
        button.textContent = 'Copied'
        setTimeout(() => (button.textContent = 'Copy'), 1500)
      })
    })
    pre.append(button)
  }
}

interface Signature {
  Element: HTMLElement
}

/** Runs on the page, and again each time the outlet renders a new page or part of one. */
export default class PageTools extends Modifier<Signature> {
  @service declare router: RouterService
  observer?: MutationObserver

  constructor(owner: Owner, args: ArgsFor<Signature>) {
    super(owner, args)
    registerDestructor(this, () => this.observer?.disconnect())
  }

  modify(element: HTMLElement) {
    this.observer?.disconnect()
    // A link from outside (`#/states#history`) names a heading that is not there yet.
    let target = decodeURIComponent(location.hash.split('#')[2] ?? '')
    const run = () => {
      addPageTools(element, this.router.currentURL ?? '/')
      const heading = target && element.querySelector(`[id="${CSS.escape(target)}"]`)
      if (heading) {
        heading.scrollIntoView()
        target = ''
      }
    }
    // An added link or button is a mutation too, but the next pass finds nothing new.
    this.observer = new MutationObserver(run)
    this.observer.observe(element, { childList: true, subtree: true })
    run()
  }
}
