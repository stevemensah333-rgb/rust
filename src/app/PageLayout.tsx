import type { ReactNode } from 'react'
import './page.css'

interface PageLayoutProps {
  title: string
  intro: string
  className?: string
  children: ReactNode
}

/** Shared, responsive frame for the non-town, non-mission pages. */
export function PageLayout({ title, intro, className = '', children }: PageLayoutProps) {
  return (
    <main className={`coast-page ${className}`.trim()}>
      <div className="coast-page__inner">
        <header className="coast-page__hero">
          <h1 tabIndex={-1}>{title}</h1>
          <p>{intro}</p>
        </header>
        <div className="coast-page__content">{children}</div>
      </div>
    </main>
  )
}
