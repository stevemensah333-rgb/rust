// Which renderer draws each official lab's apparatus (contract in
// benchContract.ts). Exp3 is absent on purpose: the frame draws it through the
// galvanic 2D/3D bench adapter, which has its own quality controls.
import type { ComponentType } from 'react'
import type { BenchRendererProps } from './benchContract'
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
