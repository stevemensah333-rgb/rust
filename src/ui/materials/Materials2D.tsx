// The flat samples presentation: the same comparative grid drawn as SVG from the
// same SurfaceParams and the same seeded patternBlobs as the 3D masks — so the
// pattern, colours and state labels mean identical things in both presentations.
// The SVG is decoration (aria-hidden); the labelled legend carries the meaning.
import { patternBlobs, type SurfaceParams } from './surfaceState'

interface Props {
  grid: readonly (readonly SurfaceParams[])[]
  familyLabels: readonly string[]
  stateLabels: readonly string[]
}

const CELL_W = 150
const CELL_H = 104
const LABEL_W = 168
const HEAD_H = 44

export function Materials2D({ grid, familyLabels, stateLabels }: Props) {
  const rows = grid.length
  const cols = grid[0]?.length ?? 0
  const width = LABEL_W + cols * CELL_W + 190
  const height = HEAD_H + rows * (CELL_H + 12) + 16
  const beakerX = LABEL_W + cols * CELL_W + 24

  return (
    <div className="materials-2d" data-testid="materials-2d">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <rect x={0} y={0} width={width} height={height} fill="#ece5d3" />
        {stateLabels.map((label, c) => (
          <text key={label} x={LABEL_W + c * CELL_W + CELL_W / 2} y={28} textAnchor="middle" fontSize={16} fontWeight={700} fill="#102a3c">
            {label}
          </text>
        ))}
        <text x={beakerX + 70} y={28} textAnchor="middle" fontSize={16} fontWeight={700} fill="#102a3c">
          {'Glass + electrolyte'}
        </text>

        {grid.map((row, r) =>
          row.map((params, c) => {
            const x = LABEL_W + c * CELL_W + 10
            const y = HEAD_H + r * (CELL_H + 12)
            const blobs = patternBlobs(params)
            const pw = CELL_W - 20
            const ph = CELL_H - 16
            return (
              <g key={`${r}-${c}`}>
                {c === 0 && (
                  <text x={LABEL_W - 14} y={y + ph / 2 + 5} textAnchor="end" fontSize={15} fontWeight={700} fill="#102a3c">
                    {familyLabels[r]}
                  </text>
                )}
                <rect x={x} y={y} width={pw} height={ph} rx={5} fill={params.base} stroke="#102a3c" strokeWidth={2} />
                {blobs.holes.map((h, i) => (
                  <circle key={`h${i}`} cx={x + h.x * pw} cy={y + h.y * ph} r={h.r * pw} fill={params.substrate} />
                ))}
                {blobs.patches.map((b, i) => (
                  <circle key={`p${i}`} cx={x + b.x * pw} cy={y + b.y * ph} r={Math.max(1.5, b.r * pw)} fill={params.patch} opacity={0.92} />
                ))}
                {blobs.pits.map((pit, i) => (
                  <circle key={`t${i}`} cx={x + pit.x * pw} cy={y + pit.y * ph} r={Math.max(1, pit.r * pw)} fill={params.pit} />
                ))}
                {blobs.flakes.map((f, i) => (
                  <rect
                    key={`f${i}`}
                    x={x + f.x * pw - f.r * pw}
                    y={y + f.y * ph - f.r * pw * 0.55}
                    width={f.r * pw * 2}
                    height={f.r * pw * 1.1}
                    fill={params.patch}
                    transform={`rotate(${(f.rot * 180) / Math.PI} ${x + f.x * pw} ${y + f.y * ph})`}
                  />
                ))}
              </g>
            )
          }),
        )}

        {/* Glass beaker with electrolyte and still bubbles */}
        <g>
          <rect x={beakerX + 18} y={HEAD_H + 60} width={104} height={150} rx={10} fill="#ffffff" fillOpacity={0.4} stroke="#102a3c" strokeWidth={2.5} />
          <rect x={beakerX + 26} y={HEAD_H + 118} width={88} height={84} fill="#e08a3c" opacity={0.92} />
          {([
            [48, 150], [70, 168], [92, 142], [58, 188], [84, 196],
          ] as const).map(([dx, dy], i) => (
            <circle key={i} cx={beakerX + dx} cy={HEAD_H + dy} r={4 + (i % 3)} fill="none" stroke="#dff3f7" strokeWidth={2} />
          ))}
          <rect x={beakerX + 8} y={HEAD_H + 228} width={124} height={14} rx={7} fill="#1e6fa8" />
          <path d={`M ${beakerX + 14} ${HEAD_H + 235} q 10 -4 20 0 t 20 0 t 20 0 t 20 0 t 20 0`} fill="none" stroke="#bfe6ee" strokeWidth={2.5} />
        </g>
      </svg>
    </div>
  )
}
