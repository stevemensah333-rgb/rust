# Accessibility audit — 2026-12-22

Scope: landing page, lab catalogue (town/explore + student hub), every
shipped official experiment (Exp1–6 benches and presentations), notebook,
the local file dialogs (Data backup/restore/clear, landing load, student
pack import, teacher results import), teacher workspace and settings.
Aim: WCAG 2.2 AA. **This audit does not claim full WCAG conformance** —
automated checks cannot prove that, and several conditions below were
simulated rather than exercised on real hardware/assistive technology.

## Actually tested conditions

- Browser: **Chromium 158.0.8127.0 headless** (the only browser installed
  in the audit sandbox; Firefox/WebKit binaries unavailable locally —
  CI runs the e2e suite on Chromium/Firefox/Edge over http://).
- Viewports: **1440 / 1024 / 768 / 360 CSS px**, plus **320 CSS px**
  (≈200% zoom at a 1440-equivalent width) for reflow.
- "Phone/tablet": CDP/Playwright viewport emulation only. **No real
  phone or tablet was available.** Touch targets were measured from CSS
  layout boxes, not touched.
- Screen readers: **none available** (no NVDA/JAWS/VoiceOver in the
  sandbox). Evidence is the DOM accessibility tree as exposed to
  Chromium (axe-core name/role computation, Playwright role locators)
  plus scripted keyboard walks. A real screen-reader pass is still
  recommended before any conformance claim.
- Reduced motion: `prefers-reduced-motion` emulation; CSS animation
  inventory and the town diorama's reduced-motion behaviour were
  checked under it.
- Builds: production PWA served by `vite preview`; the single-file
  build was re-checked with its e2e spec (9 tests).

Method: an exploratory axe sweep (wcag2a/2aa/21a/21aa/22aa tags) over 14
routes × 4 viewports and 7 interactive states, scripted Tab walks,
target-size measurement, 320px reflow checks, a reduced-motion
animation inventory, and live-region/canvas/SVG inventories. Four
findings were real defects; each was fixed minimally and given a
regression test in `e2e/accessibility.spec.ts`.

## Findings and fixes

### 1. Exp6 bench SVG broke axe rules at every viewport (serious)

`SilverPenniesBench` rendered the whole bench scene as
`<svg role="img" aria-label="…">` containing two *focusable* electrode
groups (`<g role="button" tabindex="0" data-electrode>`). Interactive
content inside `role="img"` is hidden from assistive technology
(`nested-interactive`), and the electrodes' `aria-label`s omitted the
visible "Zn"/"Cu" text (`label-content-name-mismatch`).

Fix: the scene SVG is now `role="group"` (the electrodes remain
reachable and operable — Enter/Space connects the selected lead,
covered by test), and the accessible names now start with the visible
text ("ZnZinc electrode …", "CuCopper penny …") so name-from-content
matches what sighted students see. A full radio-based alternative for
every electrode action already existed and still does. After the fix,
axe is clean on Exp6 at all four viewports.

### 2. Confirmation panels did not contain focus or honour Escape

The restore/clear-data confirmations (Data screen), the landing
"load saved progress" confirmation, and the student/teacher import
reviews moved focus to their title on open and returned it on
close (good), but Tab escaped to the page header and Escape did
nothing — a keyboard user could wander behind a destructive-action
question.

Fix: a shared `confirmKeyDown` handler (`src/ui/confirmTrap.ts`)
cycles Tab/Shift+Tab inside the panel and makes Escape cancel,
wired into all four panels (Data restore, Data clear, landing load,
student pack import, teacher import review). Focus return to the
opening control was already in place and is now exercised by test:
after Escape the file input holds focus again.

### 3. Standalone links were 20px tall (WCAG 2.2 AA target size)

The lab "Back to the town / landing page" links, the town Places list
links/buttons, and the town Lab log links measured **20 CSS px** high.
Inline links inside a paragraph (e.g. "Your data" on the landing
page, "Open the Fruit Juice Objective lab") fall under the WCAG
inline exception and were left alone.

Fix: `min-height: 28px` with inline-flex centring on `.mission-exit a`,
`a.back-link`, `.town-places li a`, `.town-place-button` and
`.town-lablog a`. Measured after: back-link 28px at 360px; Places
28px at 1024px (the list is screen-reader-first and reveals itself
while focused); Lab log 60–100px wrapped lines at 360px; phone town
cards were already 154px.

### 4. Exp3 bench overflowed horizontally at 320px (reflow)

`.labbench-stage` combined `aspect-ratio: 16/9.6` with
`min-height: 240px`, which forces a 400px-wide stage in a 248px
column — the page scrolled sideways at 200% zoom.

Fix: `max-width: 100%` on the stage (aspect-ratio then yields to the
column width) and a 160px `min-height` under 34rem so the bench stays
usable. After: `scrollWidth == innerWidth` at 320px on every route
swept, Exp3 included.

## Checked and found sound (no change)

- **axe**: clean (wcag2a/2aa/21a/21aa/22aa) on all 14 routes at
  1440/1024/768/360 after the Exp6 fix — it was already clean
  everywhere else — and in the interactive states: Exp5 after a
  trial, Exp3 setup, Data restore/clear confirmations, teacher
  PIN-mismatch, empty teacher dashboard, teacher create-class form.
- **Keyboard**: Tab walks on landing/Data/teacher-PIN showed a focus
  indicator on every sampled stop; no positive `tabindex` traps were
  found; the town's canvas is never the only way anywhere (Places and
  Lab log lists mirror every hotspot, phone cards are real links).
- **Status/readouts**: Exp5 announces its post-trial outcome via
  `role="status"` ("Trial run. The readings are below and in your
  evidence notebook."), setup feedback uses a polite live region,
  the mission narrates through a polite live region, and the Data/
  Teacher/Student status lines are `role="status"`/`role="alert"`.
  Canvas/SVG scenes are either labelled or paired with the text
  controls above; colours are never the only carrier (labels carry
  names, badges carry words as well as colour).
- **Reduced motion**: zero running CSS animations on home/explore/Exp5
  under emulation; the town diorama renders on demand instead of
  animating (see docs/performance.md).
- **Plain language**: interface copy already uses short sentences and
  everyday words with scientific terms introduced in context; no
  finding required a rewrite. (Readability was judged by inspection,
  not by a readability-score tool or by testing with 13–18-year-olds.)

## Limitations — read before quoting this audit

- No real screen reader, phone, tablet, Firefox, or WebKit was
  exercised; only Chromium headless with viewport emulation.
- Axe covers roughly a third of WCAG success criteria; passing axe is
  evidence for those criteria only.
- Target-size figures come from layout boxes at emulated widths; the
  crude automated scan's raw flags (1×1 sr-only inputs, 16–20px
  native radio inputs whose labels are the effective targets) were
  verified by hand as false positives.
- Scores such as "77 checks ok" from the exploratory sweep are
  counts of scripted assertions, not conformance percentages.

## Regression coverage

`e2e/accessibility.spec.ts` (new, wired into `playwright.config.ts`):
Exp6 axe-clean + keyboard-operated electrodes; lab back-link ≥24px
at 360px; town Lab log links ≥24px at 360px once revealed; Exp3
no-overflow at 320px; restore confirmation Tab trap + Escape +
focus return. Gates after fixes: typecheck clean, unit 924/82,
affected e2e batches green (97 tests incl. the 5 new ones),
single-file e2e 9 passed, production build budgets green
(precache 28 entries, dist 3,994.5 KB / 5,120 KB).
