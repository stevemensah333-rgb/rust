// V3.2 G03-G05: the Notebook's "Your expedition" block says the right thing
// in each load state (rendered to static markup; no DOM needed).
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { strings } from '../../content/strings'
import { ExpeditionView } from './ExpeditionBlock'

const render = (state: Parameters<typeof ExpeditionView>[0]['state']) => renderToStaticMarkup(createElement(ExpeditionView, { state }))

describe('ExpeditionView', () => {
  it('a failed load says the expedition could not be loaded, not a class pack message', () => {
    const html = render({ status: 'failed' })
    expect(html).toContain(strings.progression.expeditionFailed)
    expect(html).toContain('Your expedition could not be loaded.')
    expect(html).not.toContain(strings.student.importFailed)
  })

  it('while loading it says so', () => {
    expect(render({ status: 'loading' })).toContain(strings.progression.loading)
  })
})
