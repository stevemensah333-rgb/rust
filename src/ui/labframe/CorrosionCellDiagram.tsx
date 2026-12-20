// Optional labelled diagram of the corrosion cell for the Exp1 explanation
// step: one piece of steel wool in salty water showing the four ACME
// requirements — anode sites, cathode sites, the metallic pathway (electrons
// through the wool) and the electrolyte (ions through the liquid) — plus
// oxygen as a reactant. Procedural SVG only; it carries no readings and no
// rates. The text equivalent (the same points in words) is always visible,
// so nothing is available only as a picture.
import { useId, useState } from 'react'
import { strings } from '../../content/strings'

const t = strings.lab

const INK = '#102a3c'
const PAPER = '#f9f6ed'
const LIQUID = '#b7d0dc'
const WOOL = '#93a3ad'
const ANODE_TINT = '#c8632a'
const CATHODE_TINT = '#5b84a8'
const ELECTRON = '#c8632a'

export function CorrosionCellDiagram() {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  const arrowId = `${uid}-arrow`
  return (
    <figure className="labframe-diagram">
      <figcaption>
        <strong>{t.corrosionDiagramTitle}.</strong> {t.corrosionDiagramAlt}
      </figcaption>
      <button
        type="button"
        className="labframe-tool"
        aria-expanded={open}
        aria-controls={`${uid}-svg`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? t.corrosionDiagramHide : t.corrosionDiagramShow}
      </button>
      <ul className="labframe-diagram-points">
        {t.corrosionDiagramPoints.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {open && (
        <svg
          id={`${uid}-svg`}
          data-testid="corrosion-cell-diagram-svg"
          viewBox="0 0 560 340"
          role="img"
          aria-label={t.corrosionDiagramAlt}
          className="labframe-diagram-svg"
        >
          <defs>
            <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={INK} />
            </marker>
          </defs>

          {/* metallic pathway label */}
          <text x={280} y={36} textAnchor="middle" fontSize={17} fontWeight={700} fill={INK}>
            Metallic pathway
          </text>
          <text x={280} y={56} textAnchor="middle" fontSize={13} fill={INK}>
            electrons through the steel wool
          </text>

          {/* jar of salty water */}
          <path d="M170 96 L390 96 L382 306 Q280 322 178 306 Z" fill={LIQUID} opacity="0.55" stroke={INK} strokeWidth="2" />
          <path d="M160 92 H400" stroke={INK} strokeWidth="3" strokeLinecap="round" />

          {/* oxygen label + supply arrow */}
          <text x={452} y={76} textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>
            Oxygen
          </text>
          <text x={452} y={94} textAnchor="middle" fontSize={12} fill={INK}>
            (a reactant)
          </text>
          <path d="M452 104 C440 140 430 150 428 176" fill="none" stroke={INK} strokeWidth="2" markerEnd={`url(#${arrowId})`} />
          <circle cx={425} cy={190} r="4" fill={PAPER} stroke={INK} />
          <circle cx={418} cy={206} r="3" fill={PAPER} stroke={INK} />

          {/* steel wool mass with anode/cathode sites */}
          <ellipse cx={280} cy={272} rx={86} ry={30} fill={WOOL} opacity="0.75" />
          <g fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.85">
            <path d="M215 288c-6-12 4-18 2-28c-2-9 5-13 3-21" />
            <path d="M245 294c-6-14 4-20 2-31c-2-10 6-14 4-23" />
            <path d="M280 296c-5-15 4-21 2-32c-2-11 5-15 3-23" />
            <path d="M315 294c-5-14 4-20 2-30c-2-10 5-14 3-21" />
            <path d="M345 288c-6-11 3-17 1-26c-2-8 5-11 2-18" />
          </g>
          <ellipse cx={232} cy={282} rx={26} ry={15} fill={ANODE_TINT} opacity="0.5" />
          <ellipse cx={328} cy={282} rx={26} ry={15} fill={CATHODE_TINT} opacity="0.55" />

          {/* electron flow along the metallic pathway */}
          <path
            d="M232 252 C250 224 310 224 328 252"
            fill="none"
            stroke={ELECTRON}
            strokeWidth="3"
            strokeDasharray="7 6"
            markerEnd={`url(#${arrowId})`}
            className="labframe-corrosion-electron-path"
          />

          {/* dissolved ions in the electrolyte */}
          <g fontSize={15} fontWeight={700} fill={INK}>
            <text x={205} y={140}>+</text>
            <text x={345} y={150}>−</text>
            <text x={225} y={185}>−</text>
            <text x={330} y={195}>+</text>
            <text x={285} y={150}>+</text>
          </g>

          {/* side labels with leader lines */}
          <text x={96} y={256} textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>
            Anode
          </text>
          <text x={96} y={274} textAnchor="middle" fontSize={12} fill={INK}>
            iron gives up
          </text>
          <text x={96} y={289} textAnchor="middle" fontSize={12} fill={INK}>
            electrons
          </text>
          <path d="M150 272 L198 278" stroke={INK} strokeWidth="2" markerEnd={`url(#${arrowId})`} />

          <text x={468} y={256} textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>
            Cathode
          </text>
          <text x={468} y={274} textAnchor="middle" fontSize={12} fill={INK}>
            oxygen takes
          </text>
          <text x={468} y={289} textAnchor="middle" fontSize={12} fill={INK}>
            electrons
          </text>
          <path d="M414 272 L362 278" stroke={INK} strokeWidth="2" markerEnd={`url(#${arrowId})`} />
        </svg>
      )}
    </figure>
  )
}
