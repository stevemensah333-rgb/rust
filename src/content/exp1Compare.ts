// Sourced cues for Experiment 1's four cups. Outcomes are NOT here: every look
// comes from the domain (src/sim/experiment.ts).
import type { SteelWoolMedium } from '../ui/labframe/steelWoolView'

/**
 * Extra cue shown with the guide example for Cup 4 once the 15–20-minute look
 * is reached. Source: cKit Experiment 1 teacher notes, p. 5 ("gaseous bubbles
 * observed in cup #4"; "the cup will feel noticeably warmer than the other
 * three"). The guide does not give a time for these notes or any temperature.
 */
export const lookCues: Partial<Record<SteelWoolMedium, string>> = {
  peroxideSalt: 'Bubbling, and noticeably warmer than the other cups',
}
