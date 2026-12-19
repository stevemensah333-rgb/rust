import { useState, type ReactNode } from 'react'
import { strings } from '../../content/strings'
import type { Notebook as NotebookData } from '../../mission/notebook'
import { Notebook } from './Notebook'
import './notebook-layout.css'

interface Props {
  notebook: NotebookData
  onSaveReflection: (text: string) => Promise<void>
  children: ReactNode
}

/**
 * The mission stage with its field notebook beside it: a right-hand panel on wide layouts,
 * Bench/Notebook toggle buttons on narrow ones. One Notebook instance serves both
 * presentations, so journal content (including a reflection being written) is identical
 * in either mode. Toggle buttons rather than tab roles: the stage is a place, not a tab
 * panel, and plain sequential focus order keeps the bench reachable by Tab everywhere.
 */
export function NotebookLayout({ notebook, onSaveReflection, children }: Props) {
  const n = strings.notebook
  const [view, setView] = useState<'bench' | 'notebook'>('bench')

  return (
    <div className={`notebook-layout${view === 'notebook' ? ' notebook-layout-show-notebook' : ''}`}>
      <div className="notebook-tabs" role="group" aria-label={n.tablistLabel}>
        <button
          type="button"
          className="notebook-tab"
          aria-pressed={view === 'bench'}
          onClick={() => setView('bench')}
        >
          {n.tabs.bench}
        </button>
        <button
          type="button"
          className="notebook-tab"
          aria-pressed={view === 'notebook'}
          onClick={() => setView('notebook')}
        >
          {n.tabs.notebook}
        </button>
      </div>

      {/* Panel before stage in the DOM (visual order is set in CSS): Firefox scopes
          sequential Tab navigation to the journal subtree and wraps within it, so a
          trailing panel traps keyboard users away from the bench (keyboard e2e).
          Ending the document with the stage's buttons wraps correctly. */}
      <aside className="notebook-panel" aria-label={n.panelTitle}>
        <h2 className="notebook-panel-title">{n.panelTitle}</h2>
        <Notebook notebook={notebook} onSaveReflection={onSaveReflection} />
      </aside>

      <div className="notebook-stage">{children}</div>
    </div>
  )
}
