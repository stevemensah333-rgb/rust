// The Rust Coast style guide (design §9). A developer tool, so its words live
// here rather than in src/content/strings.ts, which is for student-facing text.
import { useRef, useState, type KeyboardEvent } from 'react'
import masks from '../../assets/rust/masks.json'
import { contrastRatio, wcag } from '../../styles/contrast'
import { PAINT_MIN_DE, PAINT_MIN_HUE, PAINT_MUST_DIFFER, PAINT_TONES, PALETTE, TEXT_PAIRS } from '../../styles/palette'
import { VISIONS, cvdDistance, hueGap } from '../../styles/cvd'
import { Bust, type Expression } from '../../ui/characters/Bust'
import { Dive } from '../../ui/dive/Dive'
import { Drop } from '../../ui/drop/Drop'
import { IsoBlock } from '../../ui/iso/IsoBlock'
import { RustPlate } from '../../ui/rust/RustPlate'
import { Decor } from '../../ui/town/Decor'
import { Terrain } from '../../ui/town/Terrain'
import { tileToWorld } from '../../ui/town/project'
import { StructureHotspot } from '../../ui/town/StructureHotspot'
import { Bridge } from '../../ui/town/structures/Bridge'
import { Market } from '../../ui/town/structures/Market'
import { Pier } from '../../ui/town/structures/Pier'
import { Pipeline } from '../../ui/town/structures/Pipeline'
import { Shipyard } from '../../ui/town/structures/Shipyard'
import { structureViews } from '../../town/townState'
import { LabBench } from '../../ui/labbench/LabBench'
import { DropletDiagramPanel } from '../../ui/dropdetail/DropletMoment'
import { MaterialsShowcase } from '../../ui/materials/MaterialsShowcase'
import { town } from '../../content/town'
import type { RustMask } from '../../ui/rust/rustStage'

const MASK = masks.masks[0] as RustMask
const STAGES = [0, 0.2, 0.4, 0.6, 0.8, 1]
const EXPRESSIONS: Expression[] = ['neutral', 'happy', 'worried', 'surprised', 'thinking']
const MENTOR_SKIN = '#6a4532'

const CORE = PALETTE.filter((c) => !c.token.startsWith('rust') && !c.token.startsWith('paint'))
const RAMP = PALETTE.filter((c) => c.token.startsWith('rust'))
const ZINC_SPARK = PALETTE.find((c) => c.token === 'zinc-spark')!.hex

const PAIRS = PALETTE.flatMap((a, i) => PALETTE.slice(i + 1).map((b) => ({ a, b, ratio: contrastRatio(a.hex, b.hex) }))).sort(
  (x, y) => y.ratio - x.ratio,
)
const isTextPair = (a: string, b: string) => TEXT_PAIRS.some((p) => (p.fg === a && p.bg === b) || (p.fg === b && p.bg === a))

function Verdict({ ok }: { ok: boolean }) {
  return <span className={ok ? 'verdict verdict--pass' : 'verdict verdict--fail'}>{ok ? '✓ Pass' : '✗ Fail'}</span>
}

export function StyleGuide() {
  const [level, setLevel] = useState(0.5)
  const [layers, setLayers] = useState({ rim: true, highlight: true, softEdge: true })
  const [dive, setDive] = useState<{ open: boolean; from: DOMRect | null }>({ open: false, from: null })
  const [openCircuit, setOpenCircuit] = useState(false)
  const [showTiles, setShowTiles] = useState(false)
  const [pressed, setPressed] = useState(false)
  const [tab, setTab] = useState(0)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const total = 3
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? total - 1
          : (tab + (e.key === 'ArrowRight' ? 1 : -1) + total) % total
    setTab(next)
    e.currentTarget.querySelectorAll<HTMLElement>('.rc-tab')[next]?.focus()
  }
  const [showStructures, setShowStructures] = useState(true)
  const diveDrop = useRef<HTMLButtonElement>(null)
  const closeDive = () => {
    setDive((d) => ({ ...d, open: false }))
    diveDrop.current?.focus()
  }
  const passCount = PAIRS.filter((p) => wcag(p.ratio).normalText).length

  return (
    <div className="sg">
      <header className="sg-hero">
        <div className="sg-hero__text">
          <h1>Rust Coast style guide</h1>
          <p className="sg-lede">
            One palette, one sun from the upper left, one shape language. Orange always means damage, and anything with a
            thick outline can be touched.
          </p>
          <p className="sg-note">Developer page. The app never ships it.</p>
        </div>
        <Drop size={300} label="A drop of salt water with the atom view inside: iron atoms, an iron ion leaving, electrons moving." />
      </header>

      <main>
        <section aria-labelledby="palette">
          <h2 id="palette">Palette</h2>
          <p>Every colour is a CSS variable in <code>src/styles/tokens.css</code>.</p>
          <ul className="swatches">
            {CORE.map((c) => (
              <li key={c.token} className="swatch">
                <span className="swatch__chip" style={{ background: `var(--${c.token})` }} />
                <strong>{c.name}</strong>
                <code>--{c.token}</code>
                <code>{c.hex}</code>
                <span className="swatch__role">{c.role}</span>
              </li>
            ))}
          </ul>
          <h3>Rust ramp: corrosion only</h3>
          <p>Nothing else in the app uses these four colours. Rust also always carries texture, so colour is never the only cue.</p>
          <div className="ramp">
            {RAMP.map((c) => (
              <div key={c.token} className="ramp__step" style={{ background: `var(--${c.token})`, color: c.token === 'rust-1' || c.token === 'rust-2' ? 'var(--ink)' : 'var(--paper)' }}>
                <strong>{c.name}</strong>
                <code>{c.hex}</code>
              </div>
            ))}
          </div>
          <h3>Paint violet: painted wood and fabric only</h3>
          <p>
            The one paint tone. Canoes, market umbrellas, a few walls and shutters, with harbour blue, paper and ink. Never
            steel, never interface. Paint always comes in stripes and patterns with paper and ink, so it never reads as a
            rust patch. Paint green was dropped: its hue sat too close to zinc spark, which must stay the only cyan or teal
            in the town.
          </p>
          <ul className="swatches">
            {PAINT_TONES.map((c) => (
              <li key={c.token} className="swatch">
                <span className="swatch__chip" style={{ background: `var(--${c.token})` }} />
                <code>--{c.token}</code>
                <code>{c.hex}</code>
              </li>
            ))}
          </ul>
          <p>
            Smallest CIEDE2000 difference from each rust step and zinc spark, over normal vision and simulated protanopia,
            deuteranopia and tritanopia (Machado 2009, severity 1). Every value must be at least {PAINT_MIN_DE}. The last
            column is the CIELAB hue gap from zinc spark in normal vision, which must be at least {PAINT_MIN_HUE} degrees.
          </p>
          <div className="table-wrap">
            <table className="contrast">
              <thead>
                <tr>
                  <th scope="col">Paint tone</th>
                  {PAINT_MUST_DIFFER.map((c) => (
                    <th key={c.token} scope="col">
                      {c.name}
                    </th>
                  ))}
                  <th scope="col">Hue gap from zinc spark</th>
                </tr>
              </thead>
              <tbody>
                {PAINT_TONES.map((p) => (
                  <tr key={p.token}>
                    <th scope="row">--{p.token}</th>
                    {PAINT_MUST_DIFFER.map((c) => {
                      const worst = Math.min(...VISIONS.map((v) => cvdDistance(p.hex, c.hex, v)))
                      return (
                        <td key={c.token}>
                          {worst.toFixed(1)} <Verdict ok={worst >= PAINT_MIN_DE} />
                        </td>
                      )
                    })}
                    <td>
                      {hueGap(p.hex, ZINC_SPARK).toFixed(0)}° <Verdict ok={hueGap(p.hex, ZINC_SPARK) >= PAINT_MIN_HUE} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="contrast">
          <h2 id="contrast">Contrast</h2>
          <p>
            All {PAIRS.length} pairs, checked against WCAG 2.1 AA. {passCount} pass for body text. Pairs the interface uses for
            text are marked, and all of them pass.
          </p>
          <div className="table-wrap">
            <table className="contrast">
              <thead>
                <tr>
                  <th scope="col">Pair</th>
                  <th scope="col">Sample</th>
                  <th scope="col">Ratio</th>
                  <th scope="col">Body text (4.5)</th>
                  <th scope="col">Large text, graphics (3)</th>
                </tr>
              </thead>
              <tbody>
                {PAIRS.map(({ a, b, ratio }) => {
                  const v = wcag(ratio)
                  const used = isTextPair(a.hex, b.hex)
                  return (
                    <tr key={a.token + b.token} className={used ? 'contrast__used' : undefined}>
                      <th scope="row">
                        {a.name} / {b.name}
                        {used && <span className="contrast__tag">used for text</span>}
                      </th>
                      <td>
                        <span className="contrast__sample" style={{ color: a.hex, background: b.hex }}>
                          Aa
                        </span>
                      </td>
                      <td className="contrast__ratio">{ratio.toFixed(2)}:1</td>
                      <td>
                        <Verdict ok={v.normalText} />
                      </td>
                      <td>
                        <Verdict ok={v.largeText} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="type">
          <h2 id="type">Type</h2>
          <p>
            Bricolage Grotesque for titles and big numbers. Atkinson Hyperlegible, designed for legibility, for everything else.
            Both are bundled with the app. The scale steps by 1.25, and nothing goes below 16 px.
          </p>
          <div className="type-scale">
            <p className="t-6 display">Rust Coast</p>
            <p className="t-5 display">0.67 V</p>
            <p className="t-4 display">The bridge</p>
            <p className="t-3 display">Fix the town</p>
            <p className="t-2">Which metal will corrode?</p>
            <p className="t-1">Zinc gives up its electrons so the steel doesn't have to.</p>
            <p className="t-0">
              Tap a drop of salt water to look inside. The metal is losing atoms, one at a time, and the electrons travel through
              the wire.
            </p>
          </div>
        </section>

        <section aria-labelledby="shapes">
          <h2 id="shapes">Shapes and light</h2>
          <p>One sun from the upper left. Every block has a lit top, a mid left face and a dark right face. No real-time lighting.</p>
          <div className="blocks">
            <figure>
              <IsoBlock w={120} d={90} h={46} tones={{ top: 'var(--sand-top)', left: 'var(--sand-left)', right: 'var(--sand-right)' }} title="A sand block, lit from the upper left" />
              <figcaption>Scenery: no outline</figcaption>
            </figure>
            <figure>
              <IsoBlock w={70} d={70} h={110} tones={{ top: 'var(--harbour-top)', left: 'var(--harbour-left)', right: 'var(--harbour-right)' }} title="A harbour-blue block, lit from the upper left" />
              <figcaption>Scenery, tall</figcaption>
            </figure>
            <figure>
              <button type="button" className="block-button" aria-label="Steel sample, can be picked up">
                <IsoBlock w={90} d={60} h={34} outlined tones={{ top: 'var(--steel-top)', left: 'var(--steel-left)', right: 'var(--steel-right)' }} title="" />
              </button>
              <figcaption>Something you can touch: thick outline</figcaption>
            </figure>
          </div>
        </section>

        <section aria-labelledby="touch">
          <h2 id="touch">Things you can touch</h2>
          <p>A thick ink outline marks everything interactive. Press Tab to see the focus ring: paper inside, ink outside, so it shows on any background.</p>
          <div className="buttons">
            <button type="button" className="btn btn--primary">Run the experiment</button>
            <button type="button" className="btn btn--secondary">Reset</button>
            <button type="button" className="btn btn--secondary" disabled>
              Fast-forward
            </button>
          </div>
          <p>
            On harbour blue, use Paper buttons only. A blue button's ink outline against blue is 2.75:1, below the 3:1 that
            interface edges need.
          </p>
          <div className="buttons buttons--on-blue">
            <button type="button" className="btn btn--secondary">Place zinc</button>
            <button type="button" className="btn btn--secondary">Clip the wire</button>
          </div>
        </section>

        <section aria-labelledby="hud">
          <h2 id="hud">Game HUD, objective strip and buttons (V3.1)</h2>
          <p>
            Design fixture for this page only; the real lab draws these from its own state. Crimson marks the one main
            action and the current objective. Other filled keys are charcoal. Outlines mark what can be touched; panels
            are quiet surfaces. Crimson never fills scenery or apparatus (a test guards it).
          </p>
          <div className="labframe" style={{ padding: 0 }}>
            <div className="labframe-hud">
              <header className="labframe-objective">
                <p className="labframe-kicker">Objective</p>
                <h3 style={{ gridArea: 'title', margin: 0, fontSize: '1.5rem' }}>Experiment 0: Sample lab</h3>
                <p className="labframe-question">Which liquid makes steel wool rust fastest?</p>
                <p className="labframe-town">Harbour waterfront</p>
                <div className="labframe-toolbar">
                  <button type="button" className="labframe-tool" disabled>
                    Undo last change
                  </button>
                  <button type="button" className="labframe-tool">
                    Show hint
                  </button>
                </div>
              </header>
              <ol className="labframe-stages">
                <li><button type="button" className="labframe-stage-btn is-done">Set up</button></li>
                <li><button type="button" className="labframe-stage-btn is-current" aria-current="step">Predict</button></li>
                <li><button type="button" className="labframe-stage-btn is-locked">Run &amp; observe</button></li>
                <li><button type="button" className="labframe-stage-btn is-locked">Explain</button></li>
              </ol>
            </div>
            <div className="labframe-objective-strip">
              <p className="labframe-stage-hint">Choose a prediction, then run the trial.</p>
              <p className="labframe-feedback">Bench ready.</p>
            </div>
          </div>
          <div className="buttons">
            <button type="button" className="labframe-primary">Run the trial</button>
            <button type="button" className="coast-btn">Export results</button>
            <button type="button" className="coast-btn coast-btn--quiet">Cancel</button>
            <button type="button" className="mission-btn">Next</button>
            <button type="button" className="labframe-primary" disabled>
              Not ready
            </button>
          </div>
        </section>

        <section aria-labelledby="rust">
          <h2 id="rust">Rust stages</h2>
          <p>
            One steel plate from clean (0) to failed (1). Patches come from masks made once at build time. They spread and darken
            through the ramp, then pits, flakes and holes appear.
          </p>
          <div className="plates">
            {STAGES.map((l) => (
              <figure key={l}>
                <RustPlate mask={MASK} level={l} width={160} title={`Steel plate at corrosion level ${l}`} />
                <figcaption>{l.toFixed(1)}</figcaption>
              </figure>
            ))}
          </div>
          <div className="scrub">
            <label htmlFor="rust-level">Corrosion level: {level.toFixed(2)}</label>
            <input id="rust-level" type="range" min="0" max="1" step="0.01" value={level} onChange={(e) => setLevel(Number(e.target.value))} />
            <RustPlate mask={MASK} level={level} width={320} title={`Steel plate at corrosion level ${level.toFixed(2)}`} />
          </div>
        </section>

        <section aria-labelledby="characters">
          <h2 id="characters">Characters</h2>
          <p>The mentor, a corrosion engineer. Flat geometric shapes; the five expressions only swap the eyebrows and mouth.</p>
          <div className="busts">
            {EXPRESSIONS.map((e) => (
              <figure key={e}>
                <Bust expression={e} skin={MENTOR_SKIN} title={`Mentor, ${e}`} size={130} />
                <figcaption>{e[0]!.toUpperCase() + e.slice(1)}</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section aria-labelledby="drop">
          <h2 id="drop">The salt-water drop</h2>
          <p>
            The atom view runs inside a circular mask, under a glossy rim, a curved highlight and a soft edge. With reduced motion
            on, it holds still. Turn the layers off to see how it's built.
          </p>
          <div className="drop-lab">
            <Drop size={220} layers={layers} label="The salt-water drop, built from its layers." />
            <fieldset>
              <legend>Layers</legend>
              {(['rim', 'highlight', 'softEdge'] as const).map((k) => (
                <label key={k} className="check">
                  <input type="checkbox" checked={layers[k]} onChange={(e) => setLayers({ ...layers, [k]: e.target.checked })} />
                  {k === 'softEdge' ? 'Soft edge' : k === 'rim' ? 'Glossy rim' : 'Highlight'}
                </label>
              ))}
            </fieldset>
          </div>
        </section>
        <section aria-labelledby="dive-demo">
          <h2 id="dive-demo">Inside the drop diagram and dive</h2>
          <p>Tap the drop to dive in. The demo shows the labelled cell inside the drop: steel corroding next to copper, electrons through the wire, ions through the water. Escape or the back button returns here.</p>
          <button
            type="button"
            ref={diveDrop}
            className="drop-button"
            aria-label="Look inside the drop of salt water"
            onClick={(e) => {
              setOpenCircuit(false)
              setDive({ open: true, from: e.currentTarget.getBoundingClientRect() })
            }}
          >
            <Drop size={160} label="A drop of salt water on the metal." />
          </button>
          <p>
            <button
              type="button"
              className="drop-link"
              onClick={(e) => {
                setOpenCircuit(true)
                setDive({ open: true, from: e.currentTarget.getBoundingClientRect() })
              }}
            >
              Show an open circuit
            </button>
          </p>
          <Dive from={dive.from} open={dive.open} onClose={closeDive}>
            <DropletDiagramPanel key={String(openCircuit)} slots={['Fe', 'Cu']} closed={!openCircuit} />
          </Dive>
        </section>
        <section aria-labelledby="town">
          <h2 id="town">Town</h2>
          <p>The coastline at half size: sea along the bottom, the harbour basin, the beach with surf by the pier, the river mouth, the hill and its water tower. Nothing here has an outline, because none of it can be touched.</p>
          <label>
            <input type="checkbox" checked={showTiles} onChange={(e) => setShowTiles(e.target.checked)} /> Show where the five structures go
          </label>
          <svg className="sg-town" viewBox={`0 0 ${town.world.w} ${town.world.h}`} width={town.world.w / 2} height={town.world.h / 2} role="img" aria-label="The town's coastline, without its five structures">
            <Terrain />
            <Decor />
            {showStructures &&
              structureViews(town, []).map((v) => <StructureHotspot key={v.structure.id} view={v} onComingSoon={() => {}} onFocusPlace={() => {}} />)}
            {showTiles &&
              town.structures.map((s) => {
                const p = tileToWorld(s.tile.x, s.tile.y)
                return (
                  <g key={s.id}>
                    <circle cx={p.x} cy={p.y} r={10} fill="var(--ink)" />
                    <text x={p.x + 16} y={p.y + 10} fontSize={32} fill="var(--ink)">
                      {s.id}
                    </text>
                  </g>
                )
              })}
          </svg>
          <label>
            <input type="checkbox" checked={showStructures} onChange={(e) => setShowStructures(e.target.checked)} /> Show the five structures (unsolved)
          </label>
          <p>The five structures at rust level 0 (top) and 0.8 (bottom). Only the steel rusts: the hull, the bridge's girder and trusses, the pipe, the pier's railings and the market roof.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[0, 0.8].map((lvl) =>
              [Shipyard, Bridge, Pipeline, Pier, Market].map((Art, i) => (
                <svg key={`${lvl}-${i}`} viewBox="-150 -170 300 300" width={240} height={240} role="img" aria-label={`Structure ${i + 1} at rust level ${lvl}`}>
                  <rect x={-150} y={-170} width={300} height={300} fill="var(--sand-top)" />
                  <Art level={lvl} />
                </svg>
              )),
            )}
          </div>
        </section>

        <section>
          <h2>Components — shared .rc-* set</h2>
          <p>
            The flat editorial components from <code>src/styles/components.css</code>, on the semantic tokens in{' '}
            <code>tokens.css</code>. Dev-only QA examples; nothing here ships. Every state pairs colour with a
            second cue (dashed border, icon glyph, weight, underline), and motion stops under reduced-motion.
          </p>

          <h3>Buttons</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <button type="button" className="rc-btn rc-btn--primary">Primary</button>
            <button type="button" className="rc-btn">Secondary</button>
            <button type="button" className="rc-btn rc-btn--quiet">Quiet</button>
            <button type="button" className="rc-btn rc-btn--danger">Danger</button>
            <button type="button" className="rc-btn rc-btn--primary rc-btn--sm">Small</button>
            <button type="button" className="rc-btn" disabled>Disabled</button>
            <button type="button" className="rc-btn rc-btn--primary" aria-busy="true">Saving</button>
            <button type="button" className="rc-btn" aria-pressed={pressed} onClick={() => setPressed((v) => !v)}>
              Pressed: {pressed ? 'on' : 'off'}
            </button>
          </div>

          <h3>Tabs</h3>
          <div className="rc-tablist" role="tablist" aria-label="Example tabs" onKeyDown={onTabKey}>
            {['Notebook', 'Bench', 'Town'].map((name, i) => (
              <button
                key={name}
                type="button"
                role="tab"
                id={'rc-tab-' + i}
                className="rc-tab"
                aria-selected={tab === i}
                aria-controls={'rc-panel-' + i}
                tabIndex={tab === i ? 0 : -1}
                onClick={() => setTab(i)}
              >
                {name}
              </button>
            ))}
            <button type="button" role="tab" className="rc-tab" aria-selected={false} aria-disabled="true" tabIndex={-1}>
              Locked
            </button>
          </div>
          {[
            'Panel one: predictions and readings live in the notebook.',
            'Panel two: run the bench, one change at a time.',
            'Panel three: places turn sound as missions are solved.',
          ].map(
            (body, i) =>
              tab === i && (
                <div key={i} role="tabpanel" id={'rc-panel-' + i} aria-labelledby={'rc-tab-' + i} className="rc-tabpanel" tabIndex={0}>
                  {body}
                </div>
              ),
          )}

          <h3>Dialog</h3>
          <button type="button" className="rc-btn rc-btn--primary" onClick={() => dialogRef.current?.showModal()}>
            Open dialog
          </button>
          <dialog className="rc-dialog" ref={dialogRef} aria-labelledby="rc-dialog-title">
            <h2 className="rc-dialog-title" id="rc-dialog-title">Replace saved progress?</h2>
            <p>Example dialog copy. Loading a backup always asks before it replaces anything on this device.</p>
            <form method="dialog" className="rc-dialog-actions">
              <button type="submit" className="rc-btn">Cancel</button>
              <button type="submit" className="rc-btn rc-btn--primary">Replace</button>
            </form>
          </dialog>

          <h3>Forms</h3>
          <div className="rc-field">
            <label className="rc-label" htmlFor="rc-name">Nickname</label>
            <span className="rc-hint" id="rc-name-hint">Shown on your notebook cover.</span>
            <input className="rc-input" id="rc-name" aria-describedby="rc-name-hint" defaultValue="Ama" />
          </div>
          <div className="rc-field">
            <label className="rc-label" htmlFor="rc-file">Progress file (.rustcoast)</label>
            <input className="rc-input" id="rc-file" type="file" aria-invalid="true" aria-describedby="rc-file-error" />
            <span className="rc-field-error" id="rc-file-error" role="alert">That file is not a Rust Coast backup.</span>
          </div>
          <div className="rc-field">
            <label className="rc-label" htmlFor="rc-note">Field note</label>
            <textarea className="rc-input rc-textarea" id="rc-note" disabled defaultValue="Disabled notes stay readable." />
          </div>
          <label className="rc-check">
            <input type="checkbox" defaultChecked /> I predict the steel will rust first
          </label>

          <h3>Statuses</h3>
          <div style={{ display: 'grid', gap: 12 }}>
            <p className="rc-status rc-status--ok" role="status">Saved on this device.</p>
            <p className="rc-status rc-status--info" role="status">This copy is ready to open offline.</p>
            <p className="rc-status rc-status--warn" role="status">Storage is nearly full — export a backup soon.</p>
            <p className="rc-status rc-status--error" role="alert">That backup could not be read.</p>
          </div>

          <h3>Notebook panel</h3>
          <div className="rc-panel rc-panel--framed">
            <p className="rc-kicker">Field entry</p>
            <h3 className="rc-panel-title">Ruled paper, double-ruled frame</h3>
            <p>The panel treatment from the landing page, shared with app screens.</p>
          </div>
        </section>

        <section aria-labelledby="lab-bench">
          <h2 id="lab-bench">Laboratory bench (prototype)</h2>
          <p>
            The reusable bench: one set of controls drives the 3D close-up and the flat drawing, and the
            voltmeter reading is worked out live by the mission electrochemistry model.
          </p>
          <LabBench prototype />
        </section>

        <section aria-labelledby="materials-lib">
          <h2 id="materials-lib">Surface materials (prototype)</h2>
          <p>
            The material/effects library: named coverage states for steel, coatings, aluminium, silver
            and copper deposits — each in its own colours — at Lite and Standard quality, with a static
            option. The legend under the samples is the same in the 3D and flat views.
          </p>
          <MaterialsShowcase prototype />
        </section>

        <section aria-labelledby="inside-the-drop">
          <h2 id="inside-the-drop">Inside the drop (teaching moment)</h2>
          <p>
            The diagram panel as it appears inside the dive dialog, shown here with steel and
            copper already in the water and both wires clipped: anode, cathode, metallic pathway
            and electrolyte, with pause, skip and reduced-motion stillness. In the lab it follows
            whatever pair is actually standing in the beakers. (The expanding drop itself is on
            the laboratory bench above.)
          </p>
          <div className="droplet-panel is-skipped">
            <DropletDiagramPanel slots={['Fe', 'Cu']} closed />
          </div>
        </section>
      </main>
    </div>
  )
}
