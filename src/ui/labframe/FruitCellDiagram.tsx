// Optional labelled diagram of the fruit cell for the explanation step:
// one jar of orange juice, the sample strip and the copper strip, the
// metallic pathway (electrons through clips/wire/meter) and the liquid
// pathway (ions through the juice). Procedural SVG only — it carries no
// readings and no numbers; the meter face is blank because the reading
// itself lives in the evidence table. The diagram can be shown or hidden;
// the text equivalent (the same points in words) is always visible, so
// nothing is available only as a picture.
import { useId, useState } from 'react'
import { strings } from '../../content/strings'

const t = strings.lab

const INK = '#102a3c'
const PAPER = '#f9f6ed'
const PANEL = '#22384a'
const JUICE = '#e08a3c'
const ZINC = '#3fe0c5'
const LEAD_RED = '#c8632a'
const SAMPLE_GREY = '#8fa3b0'
const COPPER = '#b87333'

export function FruitCellDiagram({
  sampleLabel,
  sampleCaption,
  copperCaption,
  reversed,
}: {
  /** Short name for the alt text and text equivalent, e.g. "Steel (iron)". */
  sampleLabel: string
  /** Caption under the sample strip, e.g. "Steel (iron) (anode)" or "Glass strip — no circuit". */
  sampleCaption: string
  /** Caption under the copper strip. */
  copperCaption: string
  reversed: boolean
}) {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  const leftLead = reversed ? LEAD_RED : INK
  const rightLead = reversed ? INK : LEAD_RED
  const arrowId = `${uid}-arrow`
  return (
    <figure className="labframe-diagram">
      <figcaption>
        <strong>{t.diagramTitle}.</strong> {t.diagramAlt(sampleLabel)}
      </figcaption>
      <button
        type="button"
        className="labframe-tool"
        aria-expanded={open}
        aria-controls={`${uid}-svg`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? t.diagramHide : t.diagramShow}
      </button>
      <ul className="labframe-diagram-points">
        {t.diagramPoints(sampleLabel).map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {open && (
        <svg
          id={`${uid}-svg`}
          data-testid="fruit-cell-diagram-svg"
          viewBox="0 0 560 340"
          role="img"
          aria-label={t.diagramAlt(sampleLabel)}
          className="labframe-diagram-svg"
        >
          <defs>
            <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={INK} />
            </marker>
          </defs>

          {/* Voltmeter with +/− terminal labels ( colours follow the leads; labels carry the meaning too ). */}
          <rect x={235} y={24} width={90} height={52} rx={8} fill={PANEL} stroke={INK} strokeWidth={2} />
          <rect x={247} y={34} width={66} height={24} fill="#0d2436" />
          <text x={280} y={52} textAnchor="middle" fontSize={16} fontWeight={700} fill={ZINC}>
            V
          </text>
          <circle cx={258} cy={86} r={7} fill={leftLead} stroke={PAPER} strokeWidth={2} />
          <circle cx={302} cy={86} r={7} fill={rightLead} stroke={PAPER} strokeWidth={2} />
          <text x={246} y={91} textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>
            {reversed ? '+' : '−'}
          </text>
          <text x={314} y={91} textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>
            {reversed ? '−' : '+'}
          </text>

          {/* Metallic pathway: clip leads from meter to strip tops, electron arrows sample -> meter -> copper. */}
          <path d="M258 86 C 232 118, 208 128, 200 146" fill="none" stroke={leftLead} strokeWidth={4} strokeLinecap="round" />
          <path d="M302 86 C 328 118, 352 128, 360 146" fill="none" stroke={rightLead} strokeWidth={4} strokeLinecap="round" />
          <path d="M216 124 C 210 132, 204 138, 200 144" fill="none" stroke={ZINC} strokeWidth={3} markerEnd={`url(#${arrowId})`} />
          <path d="M344 124 C 350 132, 356 138, 360 144" fill="none" stroke={ZINC} strokeWidth={3} markerEnd={`url(#${arrowId})`} />
          <text x={280} y={122} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>
            electrons — through the wire
          </text>

          {/* Strips standing in the one shared jar of juice. */}
          <rect x={189} y={140} width={22} height={150} rx={3} fill={SAMPLE_GREY} stroke={INK} strokeWidth={2} />
          <rect x={187} y={136} width={26} height={11} rx={3} fill="#b8c7d0" stroke={INK} strokeWidth={2} />
          <rect x={349} y={140} width={22} height={150} rx={3} fill={COPPER} stroke={INK} strokeWidth={2} />
          <rect x={347} y={136} width={26} height={11} rx={3} fill="#d59a5b" stroke={INK} strokeWidth={2} />
          <rect x={160} y={205} width={240} height={88} fill={JUICE} opacity={0.95} />
          <rect x={150} y={165} width={260} height={140} rx={10} fill="#ffffff" fillOpacity={0.22} stroke={INK} strokeWidth={2.5} />

          {/* Liquid pathway: ion arrows circulating through the juice between the strips. */}
          <path d="M228 242 C 256 224, 304 224, 332 242" fill="none" stroke={INK} strokeWidth={3} markerEnd={`url(#${arrowId})`} />
          <path d="M332 268 C 304 286, 256 286, 228 268" fill="none" stroke={INK} strokeWidth={3} markerEnd={`url(#${arrowId})`} />
          <text x={280} y={196} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>
            ions — through the juice
          </text>

          <text x={200} y={326} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>
            {sampleCaption}
          </text>
          <text x={360} y={326} textAnchor="middle" fontSize={13} fontWeight={700} fill={INK}>
            {copperCaption}
          </text>
        </svg>
      )}
    </figure>
  )
}
