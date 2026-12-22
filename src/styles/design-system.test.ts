import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const tokens = readFileSync('src/styles/tokens.css', 'utf8')
const components = readFileSync('src/styles/components.css', 'utf8')
const fonts = readFileSync('src/styles/fonts.css', 'utf8')

describe('semantic design tokens', () => {
  it('defines the semantic surfaces, action, focus and line tokens', () => {
    for (const token of [
      '--bg:',
      '--surface:',
      '--surface-sunken:',
      '--ink:',
      '--ink-soft:',
      '--line:',
      '--line-strong:',
      '--action:',
      '--action-hover:',
      '--action-ink:',
      '--focus:',
      '--focus-width:',
      '--danger:',
    ]) {
      expect(tokens).toContain(token)
    }
  })

  it('defines material, scenery, damage-progression and protection meanings', () => {
    for (const token of [
      '--metal:',
      '--metal-top:',
      '--scenery:',
      '--scenery-top:',
      '--damage-fresh:',
      '--damage-mild:',
      '--damage-heavy:',
      '--damage-severe:',
      '--protection:',
      '--protection-ink:',
    ]) {
      expect(tokens).toContain(token)
    }
    // Damage aliases point at the rust ramp; protection is the zinc spark.
    expect(tokens).toContain('--damage-fresh: var(--rust-1);')
    expect(tokens).toContain('--damage-severe: var(--rust-4);')
    expect(tokens).toContain('--protection: var(--zinc-spark);')
  })

  it('defines spacing, radius, border/shadow, motion, control and breakpoint scales', () => {
    for (const token of [
      '--space-1:',
      '--space-2:',
      '--space-3:',
      '--space-4:',
      '--space-5:',
      '--space-6:',
      '--space-8:',
      '--space-10:',
      '--radius-sm:',
      '--radius-lg:',
      '--radius-full:',
      '--border-control:',
      '--border-hairline:',
      '--shadow-lift:',
      '--shadow-dialog:',
      '--motion-fast:',
      '--motion-base:',
      '--motion-slow:',
      '--control-h:',
      '--control-h-sm:',
      '--bp-phone: 44rem;',
      '--bp-tablet: 64rem;',
      '--bp-wide: 80rem;',
    ]) {
      expect(tokens).toContain(token)
    }
  })

  it('keeps the bundled fonts (no remote font requests in shipped CSS)', () => {
    for (const css of [tokens, components, fonts]) {
      expect(css).not.toMatch(/url\(\s*['"]?https?:/i)
      expect(css).not.toMatch(/@import\s+url\(\s*['"]?https?:/i)
    }
    expect(fonts).toContain('@fontsource-variable/bricolage-grotesque')
    expect(fonts).toContain('@fontsource/atkinson-hyperlegible')
  })
})

describe('shared components', () => {
  it('defines buttons with primary/danger/quiet/small, disabled, loading and pressed states', () => {
    for (const sel of [
      '.rc-btn {',
      '.rc-btn--primary',
      '.rc-btn--danger',
      '.rc-btn--quiet',
      '.rc-btn--sm',
      '.rc-btn:disabled',
      ".rc-btn[aria-busy='true']",
      ".rc-btn[aria-pressed='true']",
      '.rc-btn:focus-visible',
    ]) {
      expect(components).toContain(sel)
    }
  })

  it('defines tabs, dialog, forms, statuses and notebook panels', () => {
    for (const sel of [
      '.rc-tablist',
      ".rc-tab[aria-selected='true']",
      ".rc-tab[aria-disabled='true']",
      '.rc-tabpanel',
      '.rc-dialog {',
      '.rc-dialog::backdrop',
      '.rc-dialog-title',
      '.rc-field {',
      '.rc-label',
      '.rc-hint',
      '.rc-input',
      '.rc-select',
      '.rc-textarea',
      '.rc-field-error',
      '.rc-check',
      '.rc-status--ok',
      '.rc-status--info',
      '.rc-status--warn',
      '.rc-status--error',
      '.rc-panel {',
      '.rc-panel--framed',
      '.rc-kicker',
    ]) {
      expect(components).toContain(sel)
    }
  })

  it('honours reduced motion (no transitions or spinner animation)', () => {
    expect(components).toContain('@media (prefers-reduced-motion: reduce)')
    expect(components).toContain('@media (prefers-reduced-motion: no-preference)')
  })

  it('is wired into the app entry and the dev-only style guide', () => {
    expect(readFileSync('src/main.tsx', 'utf8')).toContain("import './styles/components.css'")
    expect(readFileSync('src/dev/styleguide/main.tsx', 'utf8')).toContain('styles/components.css')
    // The style guide entry stays dev-only (served by the serve-only plugin, never built).
    expect(readFileSync('vite.config.ts', 'utf8')).toContain("apply: 'serve'")
  })

  it('keeps crimson on interface controls only, never scenery or apparatus (it collapses onto rust in deuteranopia)', () => {
    const scenery = [
      'diorama', 'town', 'labbench', 'materials', 'iso', 'boat', 'rust', 'sky', 'drop', 'dive', 'characters', 'dropdetail',
    ].flatMap((d) => listFiles(`src/ui/${d}`))
    const benches = listFiles('src/ui/labframe').filter((f) => /(Bench|Diagram|Diagrams)\.tsx$/.test(f))
    const offenders = [...scenery, ...benches].filter((f) => /var\(--(action|crimson)|#c8102e|#9e0b23/i.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})

function listFiles(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(css|tsx?)$/.test(e.name) && !/\.test\./.test(e.name))
    .map((e) => join(e.parentPath, e.name))
}
