// The Rust Coast wordmark: a galvanised steel plate carrying a harbour wave,
// with rust creeping up from its bottom edge — the one place rust belongs — and
// a single zinc-spark rivet. The plate is drawn, not an image file, so it stays
// crisp at every size and costs no download.
import { strings } from '../../content/strings'
import './wordmark.css'

export function WordmarkMark({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
      className="wordmark-mark"
    >
      <rect x="2.5" y="2.5" width="43" height="43" rx="9" fill="var(--steel-left)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M2.5 30c6-5 10 3 16-1s10 3 16-1 8 2 11 0v15.5H2.5Z" fill="var(--harbour)" />
      <path d="M6 41.5c4-1 5-4 9-3 1 3-1 5-3 6.5" fill="var(--rust-2)" />
      <path d="M13 44c4.5-1 6.5-3.6 10-3 .6 2.6-1.4 4.3-4.5 4.5" fill="var(--rust-3)" />
      <circle cx="38.5" cy="10.5" r="3" fill="var(--zinc-spark)" stroke="var(--ink)" strokeWidth="2" />
    </svg>
  )
}

/**
 * The wordmark as it appears in the top bar, landing header and footer.
 * `light` sets it in paper for dark grounds; the accessible name stays “Rust Coast”.
 */
export function Wordmark({ light = false, subline = false }: { light?: boolean; subline?: boolean }) {
  return (
    <span className={`wordmark${light ? ' wordmark-light' : ''}`}>
      <WordmarkMark size={subline ? 40 : 34} />
      <span className="wordmark-text">
        <span className="wordmark-name">
          Rust <span className="wordmark-coast">Coast</span>
        </span>
        {subline && <span className="wordmark-sub">{strings.landing.wordmarkSub}</span>}
      </span>
    </span>
  )
}
