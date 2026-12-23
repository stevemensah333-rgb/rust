// Which renderer draws each official lab's apparatus (contract in
// benchContract.ts). Exp3 is absent on purpose: the frame draws it through the
// galvanic 2D/3D bench adapter, which has its own quality controls, and adds
// the lab's apparatus controls from SETUP_CONTROLS beside it (A08).
import type { ComponentType } from 'react'
import type { BenchRendererProps } from './benchContract'
import type { ApparatusValue } from '../../sim/experiment'
import { FruitCellControls } from './FruitCellControls'
import { SteelWoolBench } from './SteelWoolBench'
import { DisplacementBench } from './DisplacementBench'
import { PolyCoatBench } from './PolyCoatBench'
import { SilverPenniesBench } from './SilverPenniesBench'
import { QuickSilverBench } from './QuickSilverBench'

export const BENCH_RENDERERS: Readonly<Record<string, ComponentType<BenchRendererProps>>> = {
  'corrosion-exposure': SteelWoolBench,
  'mr-copper-miss-sulfate': DisplacementBench,
  'poly-coat': PolyCoatBench,
  'silver-pennies': SilverPenniesBench,
  'quick-silver': QuickSilverBench,
}

export interface SetupControlsProps extends Omit<BenchRendererProps, 'presentation'> {
  optionLabel: (varId: string, value: ApparatusValue) => string
}

/**
 * Apparatus controls the frame shows under an adapter-drawn bench during set
 * up. Their variables are listed in BENCH_OWNED_VARIABLES, so the set-up
 * panel does not offer them again.
 */
export const SETUP_CONTROLS: Readonly<Record<string, ComponentType<SetupControlsProps>>> = {
  'fruit-juice-objective': FruitCellControls,
}
