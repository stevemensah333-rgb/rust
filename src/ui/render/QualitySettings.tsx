// The quality picker as plain accessible HTML: a fieldset of native radios
// (keyboard-operable, announced correctly, no custom widget behaviour).
// High is disabled with its reason until a scene has run within budget.
import { useId } from 'react'
import { strings } from '../../content/strings'
import { QUALITY_TIERS, type QualityTier } from './quality'
import './quality.css'

interface Props {
  tier: QualityTier
  onChange: (tier: QualityTier) => void
  /** True once a measured scene has run inside the shared budget. */
  highPermitted: boolean
}

export function QualitySettings({ tier, onChange, highPermitted }: Props) {
  const t = strings.render
  const uid = useId().replace(/:/g, '')
  const labels: Record<QualityTier, string> = {
    '2d': t.tier2d,
    lite3d: t.tierLite,
    standard: t.tierStandard,
    high: t.tierHigh,
  }
  const highLocked = !highPermitted

  return (
    <fieldset className="render-quality">
      <legend className="render-quality-label">{t.label}</legend>
      <div className="render-quality-options">
        {QUALITY_TIERS.map((option) => {
          const disabled = option === 'high' && highLocked
          return (
            <label key={option} className="render-quality-option">
              <input
                type="radio"
                name={`${uid}-quality`}
                value={option}
                checked={tier === option}
                disabled={disabled}
                aria-describedby={disabled ? `${uid}-high-hint` : undefined}
                onChange={() => onChange(option)}
              />
              <span>{labels[option]}</span>
            </label>
          )
        })}
      </div>
      {highLocked && (
        <p id={`${uid}-high-hint`} className="render-quality-hint">
          {t.highLocked}
        </p>
      )}
    </fieldset>
  )
}
