// The people who talk in the games.
import { characters } from '../../content/characters'
import { voyageText as t } from '../../content/exp1Voyage'
import { foundryText } from '../../content/exp2Foundry'
import { bayText } from '../../content/exp3Bay'
import { marketText } from '../../content/exp4Market'
import { studioText } from '../../content/exp5Studio'
import { platingText } from '../../content/exp6Plating'
import { Bust } from '../../ui/characters/Bust'

export function Speaker({ who, mood }: { who: 'ama' | 'captain' | 'afua' | 'kwesi' | 'kwabena' | 'nanah' | 'kobena'; mood: 'neutral' | 'happy' | 'worried' | 'thinking' }) {
  if (who === 'ama') return <Bust expression={mood} title={t.ama} skin={characters[0]!.skin} size={92} />
  if (who === 'afua') return <Bust expression={mood} title={foundryText.afua} skin={characters.find((c) => c.id === 'materials-engineer')!.skin} size={92} />
  if (who === 'kwesi') return <Bust expression={mood} title={bayText.kwesi} skin={characters.find((c) => c.id === 'electrical-engineer')!.skin} size={92} />
  if (who === 'kwabena') return <Bust expression={mood} title={marketText.kwabena} skin={characters.find((c) => c.id === 'coatings-inspector')!.skin} size={92} />
  if (who === 'nanah') return <Bust expression={mood} title={studioText.nanah} skin={characters.find((c) => c.id === 'aerospace-engineer')!.skin} size={92} />
  if (who === 'kobena') return <Bust expression={mood} title={platingText.kobena} skin={characters.find((c) => c.id === 'manufacturing-engineer')!.skin} size={92} />
  return (
    <svg viewBox="0 0 160 180" width="92" height="103.5" role="img" aria-label={t.captain}>
      <path d="M20 180Q22 132 80 128Q138 132 140 180z" fill="var(--ink)" />
      <path d="M58 130L80 156L102 130z" fill="var(--paper)" />
      <path d="M74 142h12l-3 26h-6z" fill="var(--harbour)" />
      {[62, 98].map((x) => <circle key={x} cx={x} cy="166" r="3.5" fill="var(--sand)" />)}
      <rect x="68" y="110" width="24" height="24" rx="6" fill="#5D4037" />
      <ellipse cx="80" cy="84" rx="33" ry="37" fill="#5D4037" />
      <path d="M40 62Q36 32 80 30Q124 32 120 62z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M42 58H118V68Q80 60 42 68z" fill="var(--ink)" />
      <circle cx="80" cy="47" r="7" fill="var(--sand)" stroke="var(--ink)" strokeWidth="2" />
      <circle cx="67" cy="86" r="4" fill="var(--ink)" />
      <circle cx="93" cy="86" r="4" fill="var(--ink)" />
      <g fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round">
        <path d={mood === 'worried' ? 'M59 76L74 71M86 71L101 76' : 'M59 74L74 74M86 74L101 74'} />
        <path d={mood === 'happy' ? 'M69 101Q80 113 91 101' : mood === 'worried' ? 'M70 107Q80 100 90 107' : 'M71 105L89 105'} />
      </g>
    </svg>
  )
}
