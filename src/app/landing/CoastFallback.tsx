// The 2D miniature: the same harbour the 3D scene shows, drawn as a flat
// illustration in the approved palette. It is the poster while the 3D scene
// loads, the fallback when WebGL is unavailable, and the scene itself for
// anyone who chooses the 2D view — never a placeholder. Decoration only:
// the page describes it in text and every place is reachable by link.
export function CoastFallback() {
  const f = (c: string) => ({ fill: c })
  return (
    <svg viewBox="0 0 880 600" className="coast-fallback" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="rc-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--spray)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--notebook)' }} />
        </linearGradient>
        <linearGradient id="rc-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--harbour-top)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--harbour-right)' }} />
        </linearGradient>
      </defs>

      <rect width="880" height="600" style={f('url(#rc-sky)')} />
      <circle cx="128" cy="96" r="46" style={f('var(--paper)')} />
      <circle cx="128" cy="96" r="60" fill="none" strokeWidth="3" strokeDasharray="2 10" style={{ stroke: 'var(--sand)' }} />

      {/* distant hills */}
      <path d="M0 252 Q150 196 320 240 T880 228 V320 H0 Z" style={f('var(--harbour)')} opacity="0.35" />
      <path d="M0 282 Q220 238 440 272 T880 264 V340 H0 Z" style={f('var(--harbour)')} opacity="0.22" />

      {/* sea */}
      <rect x="0" y="330" width="880" height="270" style={f('url(#rc-sea)')} />
      <g fill="none" strokeWidth="4" strokeLinecap="round" style={{ stroke: 'var(--spray)' }} opacity="0.75">
        <path d="M40 500 q22-14 44 0 t44 0" />
        <path d="M520 545 q22-14 44 0 t44 0" />
        <path d="M300 565 q22-14 44 0 t44 0" />
        <path d="M700 500 q22-14 44 0 t44 0" />
      </g>

      {/* land mass: sand top with a darker front face, river inlet in the middle */}
      <path
        d="M120 330 L330 300 L455 316 L560 288 L880 300 V470 L700 500 L430 540 L180 520 L90 430 Z"
        style={f('var(--sand)')}
      />
      <path d="M90 430 L180 520 L430 540 L700 500 L880 470 V540 L660 580 L400 600 L150 570 Z" style={f('var(--sand-right)')} opacity="0.55" />
      <path d="M455 316 L560 288 L590 340 L520 430 L470 400 Z" style={f('url(#rc-sea)')} />

      {/* bridge across the inlet */}
      <g strokeWidth="7" strokeLinecap="round" style={{ stroke: 'var(--steel-right)' }}>
        <line x1="438" y1="322" x2="578" y2="300" />
        <line x1="444" y1="340" x2="584" y2="318" />
      </g>
      <g strokeWidth="5" strokeLinecap="round" style={{ stroke: 'var(--steel-left)' }}>
        <line x1="455" y1="326" x2="465" y2="300" />
        <line x1="490" y1="319" x2="500" y2="293" />
        <line x1="525" y1="312" x2="535" y2="286" />
        <line x1="455" y1="300" x2="500" y2="293" />
        <line x1="500" y1="293" x2="545" y2="284" />
        <line x1="465" y1="300" x2="500" y2="319" />
        <line x1="500" y1="293" x2="535" y2="312" />
      </g>
      <circle cx="472" cy="308" r="6" style={f('var(--rust-2)')} />
      <circle cx="518" cy="300" r="5" style={f('var(--rust-3)')} />

      {/* lighthouse on the headland */}
      <g>
        <path d="M176 330 L186 238 H206 L216 330 Z" style={f('var(--paper)')} />
        <path d="M181 292 L211 292 L214 312 L178 312 Z" style={f('var(--paint-violet)')} />
        <rect x="182" y="224" width="28" height="18" rx="3" style={f('var(--ink)')} />
        <path d="M178 224 L196 206 L214 224 Z" style={f('var(--paint-violet-right)')} />
        <circle cx="196" cy="233" r="4" style={f('var(--zinc-spark)')} />
      </g>

      {/* houses and workshops, back right */}
      <g>
        <rect x="628" y="322" width="86" height="58" rx="6" style={f('var(--paper)')} />
        <path d="M618 326 L671 288 L724 326 Z" style={f('var(--paint-violet)')} />
        <rect x="644" y="344" width="18" height="24" rx="3" style={f('var(--harbour)')} />
        <rect x="682" y="344" width="18" height="24" rx="3" style={f('var(--ink)')} />
        <rect x="736" y="332" width="72" height="50" rx="6" style={f('var(--sand)')} />
        <path d="M728 336 L772 302 L816 336 Z" style={f('var(--harbour-right)')} />
        <rect x="752" y="352" width="16" height="22" rx="3" style={f('var(--paint-violet)')} />
        {/* striped market awning */}
        <path d="M616 392 L724 392 L712 372 L628 372 Z" style={f('var(--paint-violet-top)')} />
        <path d="M644 392 L640 372 L658 372 L660 392 Z" style={f('var(--paper)')} />
        <path d="M678 392 L676 372 L694 372 L694 392 Z" style={f('var(--paper)')} />
      </g>

      {/* shipyard: slipway, rusting hull, crane */}
      <g>
        <path d="M210 430 L330 470 L306 496 L196 458 Z" style={f('var(--galvanized)')} />
        <path d="M222 402 Q282 376 338 402 L330 438 Q280 420 230 438 Z" style={f('var(--steel-left)')} />
        <path d="M222 402 Q282 376 338 402 L336 416 Q280 394 224 416 Z" style={f('var(--steel-top)')} />
        <circle cx="258" cy="410" r="9" style={f('var(--rust-2)')} />
        <circle cx="292" cy="418" r="12" style={f('var(--rust-3)')} />
        <circle cx="316" cy="406" r="6" style={f('var(--rust-1)')} />
        <rect x="338" y="430" width="16" height="26" rx="3" style={f('var(--zinc-spark)')} />
        <rect x="372" y="330" width="14" height="118" style={f('var(--steel-right)')} />
        <line x1="379" y1="336" x2="448" y2="362" strokeWidth="10" strokeLinecap="round" style={{ stroke: 'var(--steel-right)' }} />
        <line x1="440" y1="360" x2="440" y2="398" strokeWidth="3" style={{ stroke: 'var(--ink)' }} />
        <rect x="430" y="398" width="20" height="14" rx="3" style={f('var(--ink)')} />
      </g>

      {/* pipeline along the shore */}
      <path d="M560 452 Q660 430 790 448" fill="none" strokeWidth="13" strokeLinecap="round" style={{ stroke: 'var(--steel-left)' }} />
      <path d="M560 452 Q660 430 790 448" fill="none" strokeWidth="13" strokeDasharray="4 26" strokeLinecap="round" style={{ stroke: 'var(--steel-right)' }} />
      <circle cx="688" cy="430" r="13" fill="none" strokeWidth="5" style={{ stroke: 'var(--rust-2)' }} />

      {/* palms */}
      <g fill="none" strokeLinecap="round">
        <path d="M574 400 Q584 356 604 340" strokeWidth="9" style={{ stroke: 'var(--sand-right)' }} />
        <g strokeWidth="6" style={{ stroke: 'var(--harbour-right)' }}>
          <path d="M604 340 Q578 326 560 332" />
          <path d="M604 340 Q600 318 586 308" />
          <path d="M604 340 Q622 320 640 320" />
          <path d="M604 340 Q630 338 644 350" />
        </g>
        <path d="M768 420 Q776 384 792 368" strokeWidth="8" style={{ stroke: 'var(--sand-right)' }} />
        <g strokeWidth="5" style={{ stroke: 'var(--harbour-right)' }}>
          <path d="M792 368 Q770 356 754 360" />
          <path d="M792 368 Q806 350 822 350" />
          <path d="M792 368 Q812 366 824 376" />
        </g>
      </g>

      {/* quay crates and barrels */}
      <g>
        <rect x="120" y="472" width="34" height="30" rx="4" style={f('var(--paint-violet)')} />
        <rect x="128" y="446" width="28" height="26" rx="4" style={f('var(--harbour)')} />
        <rect x="160" y="476" width="26" height="26" rx="4" style={f('var(--paper)')} />
        <circle cx="96" cy="486" r="14" style={f('var(--paint-violet-right)')} />
        <circle cx="96" cy="486" r="14" fill="none" strokeWidth="3" style={{ stroke: 'var(--ink)' }} opacity="0.35" />
      </g>

      {/* fishing boat under sail */}
      <g>
        <path d="M118 536 Q170 552 224 536 L214 562 Q170 574 126 562 Z" style={f('var(--paint-violet)')} />
        <path d="M126 550 Q170 562 214 550 L212 558 Q170 568 128 558 Z" style={f('var(--paper)')} />
        <line x1="172" y1="540" x2="172" y2="462" strokeWidth="6" strokeLinecap="round" style={{ stroke: 'var(--ink)' }} />
        <path d="M172 466 L216 524 L172 524 Z" style={f('var(--paper)')} />
        <path d="M172 466 L140 520 L172 520 Z" style={f('var(--sand)')} />
        <path d="M172 462 L196 470 L172 478 Z" style={f('var(--rust-2)')} />
      </g>

      {/* second boat and beached canoes */}
      <g>
        <path d="M596 532 Q644 546 692 532 L684 554 Q644 564 604 554 Z" style={f('var(--harbour-right)')} />
        <rect x="632" y="510" width="26" height="20" rx="4" style={f('var(--paper)')} />
        <line x1="646" y1="512" x2="646" y2="484" strokeWidth="5" strokeLinecap="round" style={{ stroke: 'var(--ink)' }} />
      </g>
      <g>
        <path d="M742 512 Q800 496 852 512 L844 530 Q798 540 750 530 Z" style={f('var(--paint-violet)')} />
        <path d="M750 518 Q798 506 844 518" fill="none" strokeWidth="5" style={{ stroke: 'var(--paper)' }} />
        <path d="M730 548 Q782 534 832 548 L824 564 Q780 572 738 564 Z" style={f('var(--harbour)')} />
      </g>

      {/* gulls */}
      <g fill="none" strokeWidth="4" strokeLinecap="round" style={{ stroke: 'var(--ink)' }}>
        <path d="M300 150 q14-12 28 0 q14-12 28 0" />
        <path d="M430 110 q11-9 22 0 q11-9 22 0" />
      </g>
    </svg>
  )
}
