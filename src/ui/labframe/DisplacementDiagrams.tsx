// Optional labelled diagrams for the Exp2 bench, in the CorrosionCellDiagram
// pattern: a toggle button, the text points always visible, and a static
// procedural SVG (role="img") when opened. Neither carries readings or
// progress — they are teaching schematics for the explanation the domain
// already assesses (passivation; oxidation/reduction), and nothing is
// available only as a picture.
import { useId, useState } from 'react'
import { strings } from '../../content/strings'

const t = strings.lab

const INK = '#102a3c'
const PAPER = '#f9f6ed'
const BLUE = '#4a86c8'
const FILM = '#9aa3ab'
const METAL = '#b4c0c8'
const COPPER = '#b87333'

function DiagramShell({
  title,
  alt,
  points,
  showLabel,
  hideLabel,
  testId,
  children,
}: {
  title: string
  alt: string
  points: readonly string[]
  showLabel: string
  hideLabel: string
  testId: string
  children: (ids: { uid: string }) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const uid = useId().replace(/:/g, '')
  return (
    <figure className="labframe-diagram">
      <figcaption>
        <strong>{title}.</strong> {alt}
      </figcaption>
      <button
        type="button"
        className="labframe-tool"
        aria-expanded={open}
        aria-controls={`${uid}-svg`}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? hideLabel : showLabel}
      </button>
      <ul className="labframe-diagram-points">
        {points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      {open && (
        <svg
          id={`${uid}-svg`}
          data-testid={testId}
          viewBox="0 0 560 320"
          role="img"
          aria-label={alt}
          className="labframe-diagram-svg"
        >
          {children({ uid })}
        </svg>
      )}
    </figure>
  )
}

/** Cross-section: solution | oxide film | aluminium, left to right. */
export function OxideFilmSchematic() {
  return (
    <DiagramShell
      title={t.dispOxideTitle}
      alt={t.dispOxideAlt}
      points={t.dispOxidePoints}
      showLabel={t.dispOxideShow}
      hideLabel={t.dispOxideHide}
      testId="exp2-oxide-schematic-svg"
    >
      {({ uid }) => {
        const filmId = `${uid}-film`
        const arrowId = `${uid}-arrow`
        return (
          <>
            <defs>
              <pattern id={filmId} width="8" height="6" patternUnits="userSpaceOnUse">
                <rect width="8" height="6" fill={FILM} />
                <path d="M0 3 H8" stroke={INK} strokeWidth="1.6" />
              </pattern>
              <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={INK} />
              </marker>
            </defs>

            {/* solution band */}
            <rect x="30" y="96" width="170" height="180" fill={BLUE} opacity="0.55" stroke={INK} strokeWidth="2" />
            <text x="115" y="76" textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>
              Copper sulfate solution
            </text>
            <text x="115" y="94" textAnchor="middle" fontSize={12} fill={INK}>
              Cu²⁺ ions make it blue
            </text>
            <g fontSize={16} fontWeight={700} fill={INK}>
              <text x="70" y="150">+</text>
              <text x="130" y="180">+</text>
              <text x="95" y="220">+</text>
              <text x="150" y="245">+</text>
            </g>

            {/* the film itself is reached only after the solution */}
            <path d="M206 186 C212 196 214 204 218 214" fill="none" stroke={INK} strokeWidth="2" markerEnd={`url(#${arrowId})`} />

            {/* oxide film band */}
            <rect x="228" y="96" width="34" height="180" fill={`url(#${filmId})`} stroke={INK} strokeWidth="2" />
            <text x="245" y="300" textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>
              Oxide film
            </text>
            <text x="245" y="316" textAnchor="middle" fontSize={12} fill={INK}>
              aluminium’s own layer
            </text>

            {/* aluminium underneath */}
            <rect x="262" y="96" width="150" height="180" fill={METAL} stroke={INK} strokeWidth="2" />
            <text x="337" y="76" textAnchor="middle" fontSize={16} fontWeight={700} fill={INK}>
              Aluminium metal
            </text>
            <text x="337" y="94" textAnchor="middle" fontSize={12} fill={INK}>
              the specimen underneath
            </text>
            <circle cx="310" cy="160" r="10" fill={PAPER} stroke={INK} strokeWidth="1.5" />
            <circle cx="355" cy="205" r="10" fill={PAPER} stroke={INK} strokeWidth="1.5" />
            <circle cx="320" cy="245" r="10" fill={PAPER} stroke={INK} strokeWidth="1.5" />

            {/* side note */}
            <text x="482" y="150" textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>
              The film is the delay
            </text>
            <text x="482" y="170" textAnchor="middle" fontSize={12} fill={INK}>
              solution must get through it
            </text>
            <text x="482" y="186" textAnchor="middle" fontSize={12} fill={INK}>
              before the metal can react
            </text>
            <path d="M412 196 C380 210 330 220 290 226" fill="none" stroke={INK} strokeWidth="2" markerEnd={`url(#${arrowId})`} strokeDasharray="6 5" />
          </>
        )
      }}
    </DiagramShell>
  )
}

/** Electron handover: specimen oxidised (dissolves), copper ions reduced (deposit). */
export function RedoxDiagram() {
  return (
    <DiagramShell
      title={t.dispRedoxTitle}
      alt={t.dispRedoxAlt}
      points={t.dispRedoxPoints}
      showLabel={t.dispRedoxShow}
      hideLabel={t.dispRedoxHide}
      testId="exp2-redox-diagram-svg"
    >
      {({ uid }) => {
        const copperId = `${uid}-copper`
        const arrowId = `${uid}-arrow`
        return (
          <>
            <defs>
              <pattern id={copperId} width="9" height="9" patternUnits="userSpaceOnUse">
                <rect width="9" height="9" fill={COPPER} />
                <path d="M-2 11 L11 -2" stroke="#8a5427" strokeWidth="2" />
              </pattern>
              <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill={INK} />
              </marker>
            </defs>

            {/* left: specimen metal losing electrons */}
            <text x="140" y="52" textAnchor="middle" fontSize={17} fontWeight={700} fill={INK}>
              Specimen metal
            </text>
            <text x="140" y="72" textAnchor="middle" fontSize={13} fill={INK}>
              atoms give up electrons
            </text>
            <rect x="50" y="96" width="180" height="170" fill={METAL} stroke={INK} strokeWidth="2" />
            <g fill={PAPER} stroke={INK} strokeWidth="1.5">
              <circle cx="100" cy="150" r="13" />
              <circle cx="150" cy="180" r="13" />
              <circle cx="105" cy="220" r="13" />
              <circle cx="170" cy="235" r="13" />
            </g>
            <text x="140" y="292" textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>
              Oxidation
            </text>
            <text x="140" y="310" textAnchor="middle" fontSize={12} fill={INK}>
              metal dissolves as ions
            </text>

            {/* electron arrows leaving the specimen */}
            <path d="M228 150 C260 140 282 132 306 128" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="6 5" markerEnd={`url(#${arrowId})`} />
            <text x="270" y="118" textAnchor="middle" fontSize={14} fontWeight={700} fill={INK}>
              e⁻ lost
            </text>
            <path d="M228 230 C262 236 284 240 308 244" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="6 5" markerEnd={`url(#${arrowId})`} />
            <text x="270" y="262" textAnchor="middle" fontSize={14} fontWeight={700} fill={INK}>
              e⁻ lost
            </text>

            {/* ions in solution (accent circles) */}
            <g fontSize={15} fontWeight={700} fill={INK}>
              <text x="322" y="112">+</text>
              <text x="338" y="256">+</text>
            </g>
            <text x="330" y="292" textAnchor="middle" fontSize={13} fill={INK}>
              in the solution
            </text>

            {/* right: copper ions gaining electrons, deposit building */}
            <text x="445" y="52" textAnchor="middle" fontSize={17} fontWeight={700} fill={INK}>
              Copper ions (blue solution)
            </text>
            <text x="445" y="72" textAnchor="middle" fontSize={13} fill={INK}>
              gain electrons at the surface
            </text>
            <rect x="345" y="96" width="200" height="170" fill={BLUE} opacity="0.45" stroke={INK} strokeWidth="2" />
            <g fontSize={16} fontWeight={700} fill={INK}>
              <text x="380" y="140">+</text>
              <text x="460" y="150">+</text>
              <text x="500" y="185">+</text>
            </g>
            <path d="M455 205 C455 225 452 238 448 250" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="6 5" markerEnd={`url(#${arrowId})`} />
            <text x="495" y="228" fontSize={14} fontWeight={700} fill={INK}>
              e⁻ gained
            </text>

            {/* deposited copper block */}
            <rect x="395" y="252" width="110" height="14" fill={`url(#${copperId})`} stroke={INK} strokeWidth="1.5" />
            <text x="450" y="292" textAnchor="middle" fontSize={15} fontWeight={700} fill={INK}>
              Reduction
            </text>
            <text x="450" y="310" textAnchor="middle" fontSize={12} fill={INK}>
              copper metal deposits
            </text>
          </>
        )
      }}
    </DiagramShell>
  )
}
