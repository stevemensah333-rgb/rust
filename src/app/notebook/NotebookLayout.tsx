import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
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
 * Bench/Notebook tabs on narrow ones. One Notebook instance serves both presentations, so
 * journal content (including a reflection being written) is identical in either mode.
 */
export function NotebookLayout({ notebook, onSaveReflection, children }: Props) {
  const n = strings.notebook
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [tab, setTab] = useState<'bench' | 'notebook'>('bench')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const onTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(e.key)) return
    e.preventDefault()
    const order: Array<'bench' | 'notebook'> = ['bench', 'notebook']
    const current = order.indexOf(tab)
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? order.length - 1
          : (current + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length
    const target = order[next]!
    setTab(target)
    tabRefs.current[next]?.focus()
  }

  const tabProps = (value: 'bench' | 'notebook', index: number) => ({
    role: 'tab' as const,
    id: `${uid}-${value}-tab`,
    'aria-selected': tab === value,
    'aria-controls': `${uid}-${value}-panel`,
    tabIndex: (tab === value ? 0 : -1) as number,
    ref: (el: HTMLButtonElement | null) => {
      tabRefs.current[index] = el
    },
    onClick: () => setTab(value),
    onKeyDown: onTabKeyDown,
  })

  return (
    <div className={`notebook-layout${tab === 'notebook' ? ' notebook-layout-show-notebook' : ''}`}>
      <div className="notebook-tabs" role="tablist" aria-label={n.tablistLabel}>
        <button type="button" className="notebook-tab" {...tabProps('bench', 0)}>
          {n.tabs.bench}
        </button>
        <button type="button" className="notebook-tab" {...tabProps('notebook', 1)}>
          {n.tabs.notebook}
        </button>
      </div>

      <div
        className="notebook-stage"
        role="tabpanel"
        id={`${uid}-bench-panel`}
        aria-labelledby={`${uid}-bench-tab`}
        tabIndex={0}
      >
        {children}
      </div>

      <aside
        className="notebook-panel"
        role="tabpanel"
        id={`${uid}-notebook-panel`}
        aria-labelledby={`${uid}-notebook-tab`}
        tabIndex={0}
      >
        <h2 id={`${uid}-panel-title`} className="notebook-panel-title">{n.panelTitle}</h2>
        <Notebook notebook={notebook} onSaveReflection={onSaveReflection} />
      </aside>
    </div>
  )
}
