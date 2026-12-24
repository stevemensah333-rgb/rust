> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../../../product-spec.md).

# Milestone 2: Simulation Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A tested, data-driven corrosion engine in `src/sim/`, plus its cited data file `src/content/simulation.ts`. The engine covers galvanic potentials, voltmeter readings, corrosion rates by environment, the area effect, coatings and scratches, sacrificial anodes, impressed current and the time dial. Every rule in spec §6 is pinned by a test written before the code.

**Architecture:**
- **Data:** every number lives in `src/content/simulation.ts` as a sourced value whose citation comes from `docs/science-sources.md`. A content test checks every citation against that file.
- **Engine:** `src/sim/` is pure TypeScript. Each rule gets one small module. Every function takes `values: SimulationValues = simulation`, so tests can use the real data or a fixture.
- **Rates and time:** rates are µm of steel (or metal) lost per year. Time is in years, except the dial, which works in days.

**Tech Stack:** TypeScript (strict), Vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-13-rust-coast-design.md` §6 (and §4 for the time dial). Values come from `docs/science-sources.md`.

## Global Constraints

- The simulation engine (`src/sim/`) is plain TypeScript with no React or DOM imports. Every chemistry rule has a Vitest test.
- Never invent scientific values. Every number in the simulation data file needs a source. If no source is available, use a clearly marked PLACEHOLDER and tell the user.
- Every sourced value's `source` string names its confidence (`verified primary`, `secondary` or `derived`) and includes a URL that appears in `docs/science-sources.md`. Values the doc marks **Unverified** are never used.
- Potentials are stored **vs SCE**. Ag/AgCl/seawater counts as SCE, as DNV-RP-B401 §6.1.5 does, and a comment says so.
- **Unconfirmed pairs:** the order of Sn, Pb and Cu is disputed. Sn–Pb, Sn–Cu and Pb–Cu are listed as `unconfirmedPairs` in the data file. The engine computes them but labels them `'unconfirmed'`. `validateContent` rejects any quiz or prediction content that uses one of them, in either order. Any mission prediction type added later must carry `galvanicPair` and pass through `validateContent`.
- Content is data: the engine returns numbers and codes, never interface text.
- Units: µm/year for corrosion rates, years for time, V for potentials, A for current, kg for anode mass.
- Work on branch `m2-simulation`, cut from `main`. Small commits; end each commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Decisions this plan makes (spec §6 leaves them open)

| Topic | Decision | Basis |
|---|---|---|
| Potentials | Midpoints of the ACA ranges; the ranges are kept for voltmeter display | science-sources §1 recommendation |
| Voltmeter range | ΔE range = [max(0, cathode.low − anode.high), cathode.high − anode.low] | Gives exactly the doc's derived pair ranges (Zn–Cu 0.61–0.73, Mg–Cu 1.23–1.33, …) |
| Environment | Five kinds: `dryAir`, `soil`, `freshWater`, `seawater`, `splash`, plus temperature 5–30 °C | EN 1993-5 / ISO 9223 ladder; G82 validity range |
| Rate | rate(metal, env) = dryAirRate(metal) × envRate(env) / envRate(dryAir) × 2^((T−25)/20) | §3 recommendation; environment factors measured for steel are applied to every metal (comment says so) |
| Galvanic strength | 0 below ΔE 0.05 V, rising linearly to 1 at 0.15 V | NPL §3.1 threshold; Engineers Edge 0.15 V harsh-environment limit |
| Area effect | anode × (1 + strength × min(Ac/Aa, maxAreaRatio)^0.5); cathode × (1 − strength) | Exponent 0.5 fits NPL §5.6 exactly (2× at 1:1, 3× at 4:1); never drops below self-corrosion (KFUPM anomaly) |
| No electrolyte | Dry air: no galvanic effect, no cathodic protection | §2 recommendation (NPL §3.4) |
| Coatings | `none`, `paint`, `zinc`, `tin`; a scratch has a width in mm and an area fraction | AGA / INFLIBNET / Oxford VR |
| Anodes | Life = count × mass × capacity × utilisation ÷ (demand × 8760); Al passivates in fresh water and soil; no CP in splash or dry air | DNV, KFUPM, Wikipedia (de Rincon), Michels & Powell |
| Impressed current | Inert anode that never depletes; protected fraction = min(1, current ÷ demand) | ECS |
| Time dial | days = 18262.5^p for p in [0, 1] (1 day → 50 years); year = 365.25 days | Spec §4 |

**PLACEHOLDERS (to report to the user):**
- Dry-air base rates for Mg, Al, Sn, Pb and Cu (set to steel's 1 µm/y).
- Voltmeter jitter ±0.01 V.
- `maxAreaRatio` 100.
- Protection current density 0.1 A/m².

## Review Focus

1. **The same metal on both clips, or a pair below the 50 mV threshold:** a 0 V reading, no anode and no NaN or Infinity anywhere downstream. Pinned in Task 3 and Task 5.
2. **Impossible physical inputs** (zero or negative area, scratch fraction 0 or ≥ 1, negative mass or years, temperature outside 5–30 °C): a `RangeError` naming the input, never a silent NaN. Pinned in Tasks 4, 5, 6, 7 and 8.
3. **A dial value outside [0, 1] or NaN** (a keyboard or drag overshoot): clamp to the nearest end, or 1 day for NaN. Pinned in Task 2.
4. **An unconfirmed pair written in reverse** (`['Cu', 'Sn']` as well as `['Sn', 'Cu']`): flagged by `validateContent`, and labelled `'unconfirmed'` by the engine. Pinned in Task 1 and Task 3.
5. **Fast-forwarding through a change of state** (anodes used up or zinc consumed partway through): steel loss never decreases as time increases, and is continuous at the break point. Pinned in Task 8.

---

## File Structure

```
src/content/types.ts          modify: new SimulationValues shape, SourcedRange, EnvironmentKind, AnodeMetal; QuizQuestion.galvanicPair
src/content/simulation.ts     rewrite: every value, cited
src/content/validate.ts       modify: recursive "every number has a source" check; unconfirmed-pair check
src/content/simulation.test.ts  new: citations exist in docs/science-sources.md; spec-level sanity checks on the data
tsconfig.sim.json             new: compiles src/sim with lib ES2023 only (no DOM)
src/sim/values.ts             nominal(), rangeOf()
src/sim/time.ts               dial ↔ days ↔ years
src/sim/potentials.ts         galvanicCouple(), voltmeterReading(), isUnconfirmedPair()
src/sim/environment.ts        Environment, environmentFactor(), selfCorrosionRate(), hasElectrolyte()
src/sim/galvanic.ts           galvanicStrength(), areaFactor(), coupledRates()
src/sim/coatings.ts           Coating, exposedSteelRate(), zincCoatingLifeYears()
src/sim/protection.ts         Protection, currentDemandA(), protectionWorks(), anodeLifeYears(), protectedFraction()
src/sim/simulate.ts           Scenario, simulateSteel(), corrosionLevel()
src/sim/index.ts              re-exports
src/sim/*.test.ts             one test file per module, plus boundary.test.ts
docs/simulation-model.md      new: equations, sources, placeholders, what the model leaves out
docs/progress.md              modify
```

---

### Task 1: Cited data file, types and content rules

**Files:**
- Modify: `src/content/types.ts`, `src/content/validate.ts`, `src/content/validate.test.ts`
- Rewrite: `src/content/simulation.ts`
- Create: `src/content/simulation.test.ts`

**Interfaces:**
- Produces (`types.ts`; replaces `EnvironmentFactor` and the old `SimulationValues`):
  ```ts
  export interface SourcedRange { low: number; high: number; unit: string; source: string; placeholder: boolean }
  export type Sourced = SourcedValue | SourcedRange
  export interface SourcedRule<T> { applies: T; source: string }
  export type EnvironmentKind = 'dryAir' | 'soil' | 'freshWater' | 'seawater' | 'splash'
  export type AnodeMetal = 'Mg' | 'Zn' | 'Al'
  export interface SimulationValues {
    potentialsV: Record<MetalId, SourcedRange>             // vs SCE, flowing seawater
    unconfirmedPairs: SourcedRule<[MetalId, MetalId]>[]
    voltmeterJitterV: SourcedValue
    galvanicThresholdV: SourcedValue
    galvanicFullEffectV: SourcedValue
    areaRatioExponent: SourcedValue
    maxAreaRatio: SourcedValue
    dryAirRateUmPerYear: Record<MetalId, SourcedValue>
    environmentRateUmPerYear: Record<EnvironmentKind, Sourced>  // carbon steel
    temperature: { referenceC: SourcedValue; doublingC: SourcedValue; minC: SourcedValue; maxC: SourcedValue }
    noElectrolyteIn: SourcedRule<EnvironmentKind[]>
    zincCoatingThicknessUm: SourcedValue
    zincProtectedWidthMm: Record<EnvironmentKind, SourcedValue>
    steelProtectionPotentialV: SourcedValue
    anodes: Record<AnodeMetal, { potentialV: SourcedValue; capacityAhPerKg: SourcedValue }>
    anodeUtilisation: SourcedValue
    anodePassivatesIn: SourcedRule<{ metal: AnodeMetal; environments: EnvironmentKind[] }>[]
    noCathodicProtectionIn: SourcedRule<EnvironmentKind[]>
    protectionCurrentDensityAPerM2: SourcedValue
  }
  ```
- `QuizQuestion` gains `galvanicPair: [MetalId, MetalId] | null`.
- Produces: `validateContent()` (same signature) with two new problem kinds:
  - **No source:** any number in `simulation` without a `source` on itself or an ancestor gives `Simulation value <path> has no source`. Recursive walk; path like `anodes.Zn.capacityAhPerKg`.
  - **Unconfirmed pair:** a quiz question using an unconfirmed pair gives `Quiz question "<id>" uses unconfirmed pair <A>–<B>`.

**Data values** (`source` strings: label + short description + URL from `docs/science-sources.md`):

| Key | Value(s) | Source / label |
|---|---|---|
| `potentialsV` (low, high) | Mg −1.63, −1.60 · Zn −1.03, −0.98 · Al −1.00, −0.76 ("typical Al alloy") · Fe −0.72, −0.60 · Cu −0.37, −0.30 · Sn −0.33, −0.30 · Pb −0.25, −0.19 | ACA flowing-seawater series, V vs SCE, secondary, `https://www.corrosion.com.au/?p=9907` (comment: original believed to be LaQue/ASTM G82 Fig. 1) |
| `unconfirmedPairs` | `['Sn','Pb']`, `['Sn','Cu']`, `['Pb','Cu']` | ACA vs ASTM G82 Fig. 2 / KFUPM / anodic index disagree, secondary, ACA URL + G82 URL |
| `voltmeterJitterV` | 0.01 | `PLACEHOLDER: display jitter only; the doc says to show ranges ("measured values vary")` |
| `galvanicThresholdV` | 0.05 | NPL Guide No. 5 §3.1, verified primary |
| `galvanicFullEffectV` | 0.15 | Engineers Edge anodic index limit for harsh/salt environments, secondary |
| `areaRatioExponent` | 0.5 | Derived: fitted to NPL §5.6 (2× at 1:1, 3× at 4:1), NPL URL |
| `maxAreaRatio` | 100 | `PLACEHOLDER: modelling cap; cited studies reach 100:1 (Total Materia, secondary) <URL>` |
| `dryAirRateUmPerYear` | Fe 1 (ISO 9223 C1 via Materials 14:5219, secondary) · Zn 0.1 (same table, zinc C1) · Mg, Al, Sn, Pb, Cu 1 | Mg, Al, Sn, Pb, Cu: `PLACEHOLDER: no dry-air rate in science-sources.md; set equal to steel` |
| `environmentRateUmPerYear` | dryAir 1 (value) · soil 12 (value) · freshWater 20–30 · seawater 35–50 · splash 75–110 (ranges) | ISO 9223 via Materials 14:5219 (secondary); EN 1993-5 via ArcelorMittal (derived ladder) |
| `temperature` | referenceC 25, doublingC 20, minC 5, maxC 30 | 25/20: derived modelling choice inside DOE 11–28 °C doubling (tpub URL); 5/30: ASTM G82 Fig. 1 caption, verified primary |
| `noElectrolyteIn` | `['dryAir']` | §2 recommendation resting on NPL §3.4, verified primary |
| `zincCoatingThicknessUm` | 100 | AGA Time to First Maintenance (3.9 mils), verified primary |
| `zincProtectedWidthMm` | dryAir 2, soil 2, freshWater 2, seawater 5, splash 5 | AGA Bare Spots, verified primary. Comment: immersion protects further, but no number is given, so the air value is used as a floor |
| `steelProtectionPotentialV` | −0.80 | DNV-RP-B401, verified primary |
| `anodes` | Zn −1.00 V, 780 A·h/kg · Al (Al-Zn-In) −1.05 V, 2000 A·h/kg · Mg −1.70 V, 1100 A·h/kg | DNV Table 10-6 (verified primary); Mg potential Farwest (verified primary); Mg capacity derived from 500 A·h/lb (Farwest) |
| `anodeUtilisation` | 0.85 | DNV Table 10-8, verified primary |
| `anodePassivatesIn` | Al in `['freshWater','soil']` | Wikipedia Galvanic anode (citing de Rincon) and open-exam-prep, secondary |
| `noCathodicProtectionIn` | `['splash', 'dryAir']` | Michels & Powell (splash), secondary; dry air per NPL §3.4 |
| `protectionCurrentDensityAPerM2` | 0.1 | `PLACEHOLDER: not in science-sources.md; retrieve DNV-RP-B401 design current densities` |

- [ ] **Step 1: Write the failing tests**

`src/content/simulation.test.ts`:
```ts
const doc = readFileSync('docs/science-sources.md', 'utf8')
it('every source URL appears in docs/science-sources.md', ...)   // walk all `source` strings; every /https?:\/\/[^\s)>]+/ match is in doc
it('every non-placeholder source names its confidence', ...)     // /verified primary|secondary|derived/i and not /unverified/i
it('every placeholder says PLACEHOLDER', ...)
it('passes validateContent', () => expect(validateContent({ ...shipped })).toEqual([]))
it('lists Sn–Pb, Sn–Cu and Pb–Cu as unconfirmed, and nothing else', ...)
it('keeps the agreed order Mg < Zn < Al < Fe by midpoint', ...)
it('makes every sacrificial anode more negative than the steel protection potential', ...)
```
`src/content/validate.test.ts` (update fixtures: `empty()` uses the real `simulation`; add `galvanicPair: null` to quiz fixtures):
```ts
it('flags a simulation number with no source anywhere above it', ...)  // clone simulation, set (c.simulation as any).extra = { x: 1 } → ['Simulation value extra.x has no source']
it('flags a quiz question that uses an unconfirmed pair, in either order', ...)  // ['Sn','Cu'] and ['Cu','Sn'] both flagged; ['Zn','Cu'] not
```
Keep the existing duplicate-id, missing-reference and placeholder tests, rewritten against the new shape (`potentialsV.Cu.source = ''`).

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run src/content`
Expected: FAIL (type errors or the missing `unconfirmedPairs`).

- [ ] **Step 3: Rewrite `types.ts`, `simulation.ts` and `validate.ts`**

`simulation.ts` starts with a header comment covering three things: potentials are vs SCE (Ag/AgCl/seawater ≈ SCE per DNV §6.1.5); environment factors are measured on carbon steel and applied to every metal; and every PLACEHOLDER must be reported. Next to each value, add a one-line `//` comment with the confidence label, as the doc's §"How to read" asks. `validate.ts` imports `isUnconfirmedPair` only after Task 3 exists. For now, implement the pair check inline over `simulation.unconfirmedPairs` (order-insensitive).

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npm run typecheck`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/content
git commit -m "feat(sim): add cited simulation data file and content rules"
```

---

### Task 2: Engine boundary and logarithmic time dial

**Files:**
- Create: `tsconfig.sim.json`, `src/sim/time.ts`, `src/sim/values.ts`, `src/sim/index.ts`, `src/sim/time.test.ts`, `src/sim/values.test.ts`, `src/sim/boundary.test.ts`
- Modify: `tsconfig.json` (add reference to `tsconfig.sim.json`)

**Interfaces:**
- Produces: `DAYS_PER_YEAR = 365.25`; `MIN_DAYS = 1`; `MAX_YEARS = 50`; `daysAtDial(p: number): number`; `dialForDays(days: number): number`; `yearsAtDial(p: number): number`.
- Produces (`values.ts`): `nominal(s: Sourced): number` (value, or midpoint of a range); `rangeOf(s: Sourced): [number, number]`.
- `tsconfig.sim.json`: extends nothing; `lib: ["ES2023"]`, `types: []`, `strict`, `noUncheckedIndexedAccess`, `noEmit`, `include: ["src/sim/**/*.ts", "src/content/simulation.ts", "src/content/types.ts"]`, `exclude: ["src/**/*.test.ts"]`. Using `window` or `document` in `src/sim` then fails `npm run typecheck`.

- [ ] **Step 1: Write the failing tests**

```ts
// time.test.ts
it('maps the dial ends to 1 day and 50 years', ...)        // daysAtDial(0) === 1; yearsAtDial(1) === 50
it('is logarithmic: the middle is the geometric mean', ...) // daysAtDial(0.5) ≈ Math.sqrt(50 * 365.25) (≈135.1)
it('round-trips through dialForDays', ...)                  // for p of [0, 0.1, 0.37, 0.9, 1]
it('only ever increases', ...)                              // 101 samples strictly increasing
it.each([[-0.2, 1], [1.4, 18262.5], [NaN, 1]])('clamps dial %s to %s days', ...)
// boundary.test.ts
it('src/sim never imports React, the DOM or browser storage', ...) // read every src/sim/*.ts (not tests); none matches /from ['"](react|react-dom|dexie)|\b(window|document|localStorage|indexedDB)\b/
```
`values` gets two small tests in `time.test.ts`'s sibling file, `values.test.ts`: `nominal` of a range is its midpoint, and `rangeOf` of a single value is `[v, v]`.

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run src/sim`
Expected: FAIL, modules missing.

- [ ] **Step 3: Implement `time.ts`, `values.ts`, `index.ts` and `tsconfig.sim.json`**

- [ ] **Step 4: Verify**

Run: `npx vitest run && npm run typecheck`
Expected: pass. As a sanity check, temporarily add `document.title` to `time.ts`, confirm `npm run typecheck` fails, then remove it.

- [ ] **Step 5: Commit**

```bash
git add tsconfig.json tsconfig.sim.json src/sim
git commit -m "feat(sim): add engine boundary and logarithmic time dial"
```

---

### Task 3: Potentials, anode selection and the voltmeter

**Files:**
- Create: `src/sim/potentials.ts`, `src/sim/potentials.test.ts`
- Modify: `src/content/validate.ts` (use `isUnconfirmedPair`), `src/sim/index.ts`

**Interfaces:**
- Consumes: `SimulationValues`, `nominal`, `rangeOf`.
- Produces:
  ```ts
  export interface GalvanicCouple {
    anode: MetalId | null; cathode: MetalId | null
    nominalV: number; rangeV: [number, number]
    confidence: 'confirmed' | 'unconfirmed'
  }
  export function galvanicCouple(a: MetalId, b: MetalId, values?: SimulationValues): GalvanicCouple
  export function voltmeterReading(a: MetalId, b: MetalId, rng: () => number, values?: SimulationValues): number
  export function isUnconfirmedPair(a: MetalId, b: MetalId, values?: SimulationValues): boolean
  ```
  The anode is the metal with the more negative midpoint. Same metal: `{ anode: null, cathode: null, nominalV: 0, rangeV: [0, 0], confidence: 'confirmed' }`. Reading = nominal + (2·rng() − 1) × jitter, clamped to `rangeV`, rounded to 0.01 V (the readout precision). `rng` is injected so tests are deterministic.

- [ ] **Step 1: Write the failing tests** (spec rules: "each metal has a potential"; "the more active metal becomes the anode"; "a reading is the difference with a little jitter")

```ts
it.each([
  ['Zn', 'Cu', 'Zn', 0.67, [0.61, 0.73]],
  ['Mg', 'Cu', 'Mg', 1.28, [1.23, 1.33]],
  ['Al', 'Cu', 'Al', 0.545, [0.39, 0.70]],
  ['Fe', 'Cu', 'Fe', 0.325, [0.23, 0.42]],
  ['Zn', 'Fe', 'Zn', 0.345, [0.26, 0.43]],
])('%s–%s: anode %s, %s V, range %j (science-sources §1 derived pairs)', ...)  // toBeCloseTo(…, 3)
it('gives the same answer whichever clip goes where', ...)       // galvanicCouple('Cu','Zn') equals ('Zn','Cu')
it('orders the confirmed metals Mg, Zn, Al, Fe from most active', ...)
it('labels Sn–Pb, Sn–Cu and Pb–Cu unconfirmed in either order, and still computes them', ...)
it('labels every pair with Fe, Zn, Mg or Al confirmed', ...)
it('reads 0 V with no anode for the same metal on both clips', ...)
it('reads the nominal value at rng 0.5 and moves at most 0.01 V', ...)  // Zn–Cu: rng 0.5 → 0.67, rng 1 → 0.68, rng 0 → 0.66
it('never reads outside the pair range', ...)                      // 200 rng values for every pair of the 7 metals
```
In `validate.test.ts`, re-run the existing unconfirmed-pair test; it should still pass after the refactor.

- [ ] **Step 2: Run to confirm failure**

Run: `npx vitest run src/sim/potentials.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `potentials.ts`; switch `validate.ts` to `isUnconfirmedPair`**

- [ ] **Step 4: Run tests**

Run: `npx vitest run && npm run typecheck`
Expected: pass.

- [ ] **Step 5: Commit**

```bash
git add src/sim src/content/validate.ts
git commit -m "feat(sim): galvanic couples, anode selection and voltmeter readings"
```

---

### Task 4: Environment and corrosion rate

**Files:**
- Create: `src/sim/environment.ts`, `src/sim/environment.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface Environment { kind: EnvironmentKind; temperatureC: number }
  export function environmentFactor(env: Environment, values?): number      // envRate(kind)/envRate(dryAir) × 2^((T−ref)/doubling)
  export function selfCorrosionRate(metal: MetalId, env: Environment, values?): number  // µm/y = dryAirRate(metal) × factor
  export function hasElectrolyte(env: Environment, values?): boolean
  ```
  If the temperature is outside [minC, maxC] or not finite, throw `RangeError('temperatureC must be between 5 and 30 °C')`.

- [ ] **Step 1: Write the failing tests** (spec rule: "rate = base rate × environment factor")

```ts
it.each([['dryAir', 1], ['soil', 12], ['freshWater', 25], ['seawater', 42.5], ['splash', 92.5]])
  ('carbon steel at 25 °C in %s corrodes at %s µm/y', ...)
it('orders environments dry air < soil < fresh water < seawater < splash', ...)
it('keeps seawater 1.5–2.5× fresh water (EN 1993-5)', ...)
it('doubles the rate per 20 °C: 5 °C halves it, 30 °C gives ×2^0.25', ...)
it('scales every metal by the same factor (zinc in seawater: 0.1 × 42.5)', ...)
it.each([4, 31, NaN])('rejects temperature %s', ...)
it('has no electrolyte only in dry air', ...)
```

- [ ] **Step 2: Run to confirm failure.** Run: `npx vitest run src/sim/environment.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `environment.ts`**
- [ ] **Step 4: Run tests.** Run: `npx vitest run && npm run typecheck`. Expected: pass.
- [ ] **Step 5: Commit** `feat(sim): corrosion rate from base rate and environment`

---

### Task 5: Galvanic couples and the area effect

**Files:**
- Create: `src/sim/galvanic.ts`, `src/sim/galvanic.test.ts`

**Interfaces:**
- Consumes: `galvanicCouple`, `selfCorrosionRate`, `hasElectrolyte`.
- Produces:
  ```ts
  export function galvanicStrength(deltaV: number, values?): number   // 0 below threshold, linear to 1 at full-effect V
  export function areaFactor(cathodeToAnodeRatio: number, strength: number, values?): number
      // 1 + strength × min(ratio, maxAreaRatio) ** exponent
  export interface CoupleInput { a: MetalId; b: MetalId; areaA: number; areaB: number }
  export interface CoupleRates { couple: GalvanicCouple; rateA: number; rateB: number }  // µm/y
  export function coupledRates(input: CoupleInput, env: Environment, values?): CoupleRates
  ```
  - With an electrolyte and an anode: anode rate = self × areaFactor(A_cathode/A_anode, s), and cathode rate = self × (1 − s).
  - Without an electrolyte, for the same metal, or when s = 0: both corrode at their own rate.
  - An area that is ≤ 0 or not finite throws `RangeError`.

- [ ] **Step 1: Write the failing tests** (spec rules: "the more active metal corrodes faster and the noble one is protected"; "the effect grows with potential difference and area ratio"; "a small anode beside a large cathode is attacked fast")

```ts
it('fits NPL §5.6: 1:1 gives 2× and 4:1 gives 3× at full strength', ...)  // areaFactor(1,1)=2, areaFactor(4,1)=3
it('attacks a small anode faster than a large one', ...)                 // Zn 1 / Fe 10 vs Zn 10 / Fe 1 in seawater
it('never slows the anode below its own rate, even with a tiny cathode', ...) // areaFactor(0.001, 1) > 1
it('caps the area ratio', ...)                                           // areaFactor(1e6,1) === areaFactor(100,1) === 11
it('grows with potential difference up to 0.15 V, then levels off', ...) // strength(0.04)=0, (0.10)=0.5, (0.15)=1, (1.2)=1
it('protects the cathode: steel coupled to zinc in seawater corrodes at 0', ...)
it('Zn–Fe 1:4 in seawater: zinc at 0.1 × 42.5 × 3', ...)                 // 12.75 µm/y
it('does nothing in dry air: both metals at their own rate', ...)
it('does nothing for Sn–Cu (0.02 V, below the 50 mV threshold)', ...)
it('gives 0 V and own rates for the same metal on both sides', ...)
it.each([0, -1, NaN, Infinity])('rejects area %s', ...)
```

- [ ] **Step 2: Run to confirm failure.** Run: `npx vitest run src/sim/galvanic.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `galvanic.ts`**
- [ ] **Step 4: Run tests.** Run: `npx vitest run && npm run typecheck`. Expected: pass.
- [ ] **Step 5: Commit** `feat(sim): galvanic couples with area-ratio effect`

---

### Task 6: Coatings and scratches

**Files:**
- Create: `src/sim/coatings.ts`, `src/sim/coatings.test.ts`

**Interfaces:**
- Consumes: `selfCorrosionRate`, `galvanicCouple`, `galvanicStrength`, `areaFactor`, `hasElectrolyte`.
- Produces:
  ```ts
  export interface Scratch { widthMm: number; areaFraction: number }   // areaFraction in (0, 1)
  export type Coating =
    | { kind: 'none' }
    | { kind: 'paint' | 'zinc' | 'tin'; scratch: Scratch | null }
  export function exposedSteelRate(coating: Coating, env: Environment, values?): number  // µm/y while the coating is intact
  export function zincCoatingLifeYears(coating: Coating & { kind: 'zinc' }, env: Environment, values?): number
  ```
  Rules while the coating is intact:
  - `none`: bare steel rate.
  - `paint`: bare rate at the scratch; 0 with no scratch.
  - `zinc`: 0 with no scratch. With a scratch: bare rate × max(0, 1 − protectedWidth(env) ÷ widthMm).
  - `tin`: 0 with no scratch. With a scratch, the rate is bare rate × areaFactor((1 − f)/f, s(ΔE Fe–Sn)) when there is an electrolyte, and the bare rate otherwise.
  - Zinc life = thickness ÷ (zinc self rate × areaFactor(f/(1 − f), s(ΔE Zn–Fe))), with f = 0 when there is no scratch.
  - A width ≤ 0 or an `areaFraction` outside (0, 1) throws `RangeError`.

- [ ] **Step 1: Write the failing tests** (spec rules: "coatings reduce exposed area"; "a scratch exposes the base metal"; "zinc still protects a scratch"; "tin makes iron at a scratch corrode faster")

```ts
it('an unscratched coating exposes no steel', ...)                       // paint, zinc, tin with scratch null → 0
it('a paint scratch exposes bare steel at the bare rate', ...)           // seawater: 42.5
it('zinc protects a 1 mm scratch completely in seawater', ...)           // 0
it('zinc protects a 2 mm scratch in air but only part of a 10 mm scratch in seawater', ...) // 10 mm → 42.5 × 0.5
it('tin makes a scratch corrode faster than bare steel in seawater', ...) // f 0.01 → 42.5 × (1 + √99) ≈ 465.4
it('tin vs zinc: the same scratch, opposite outcomes', ...)              // tin > bare > zinc (=0) for 1 mm, f 0.01
it('tin gives no extra attack in dry air', ...)                          // equals bare dry-air rate
it('zinc coating is used up faster in seawater than in fresh water, and faster when scratched', ...)
it('a 100 µm zinc coating in 25 °C seawater, unscratched, lasts 100 / 4.25 years', ...)
it.each([[{ widthMm: 0, areaFraction: 0.01 }], [{ widthMm: 1, areaFraction: 0 }], [{ widthMm: 1, areaFraction: 1 }]])
  ('rejects scratch %j', ...)
```

- [ ] **Step 2: Run to confirm failure.** Run: `npx vitest run src/sim/coatings.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `coatings.ts`**
- [ ] **Step 4: Run tests.** Run: `npx vitest run && npm run typecheck`. Expected: pass.
- [ ] **Step 5: Commit** `feat(sim): coatings and scratches (zinc protects, tin accelerates)`

---

### Task 7: Sacrificial anodes and impressed current

**Files:**
- Create: `src/sim/protection.ts`, `src/sim/protection.test.ts`

**Interfaces:**
- Consumes: `Environment`, `hasElectrolyte`.
- Produces:
  ```ts
  export type Protection =
    | { kind: 'none' }
    | { kind: 'sacrificial'; metal: AnodeMetal; count: number; massKg: number }   // massKg per anode
    | { kind: 'impressed'; currentA: number }
  export const HOURS_PER_YEAR = 8760   // as used in science-sources §4 derived consumption
  export function currentDemandA(steelAreaM2: number, values?): number
  export function protectionWorks(p: Protection, env: Environment, values?): boolean
  export function anodeLifeYears(p: Protection & { kind: 'sacrificial' }, steelAreaM2: number, values?): number
  export function protectedFraction(p: Protection, env: Environment, steelAreaM2: number, values?): number  // 0..1 while active
  ```
  - `protectionWorks` is false for `none`, in `noCathodicProtectionIn` environments, and for a sacrificial metal that passivates in that environment.
  - Sacrificial protection gives fraction 1 while it works. Impressed current gives min(1, currentA ÷ demand).
  - Impressed current never depletes. Callers treat its life as `Infinity`.
  - A count < 1, a non-integer count, mass ≤ 0, current < 0 or area ≤ 0 throws `RangeError`.

- [ ] **Step 1: Write the failing tests** (spec rules: "sacrificial anodes (Mg, Zn, Al) are used up and must be replaced"; "impressed current uses the battery")

```ts
it('uses anodes up: life = count × mass × capacity × 0.85 ÷ (demand × 8760)', ...)  // Zn 2 × 5 kg, 10 m² → 2*5*780*0.85/(1*8760)
it('makes aluminium last 2000/780 times as long as the same mass of zinc', ...)
it('doubles life with twice as many anodes', ...)
it('shows every anode alloy below the −0.80 V protection potential', ...)
it('stops aluminium anodes working in fresh water and soil (passivation)', ...)
it('lets zinc and magnesium work in fresh water and soil', ...)
it('gives no cathodic protection in the splash zone or dry air', ...)       // all three kinds
it('protects fully with enough impressed current, and half with half', ...)
it('never uses up an impressed-current anode', ...)                          // no life function; protectedFraction same at any time
it.each([...invalid inputs])('rejects %j', ...)
```

- [ ] **Step 2: Run to confirm failure.** Run: `npx vitest run src/sim/protection.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `protection.ts`**
- [ ] **Step 4: Run tests.** Run: `npx vitest run && npm run typecheck`. Expected: pass.
- [ ] **Step 5: Commit** `feat(sim): sacrificial anode depletion and impressed current`

---

### Task 8: Fast-forwarding a structure

**Files:**
- Create: `src/sim/simulate.ts`, `src/sim/simulate.test.ts`

**Interfaces:**
- Consumes: Tasks 4, 6 and 7.
- Produces:
  ```ts
  export interface Scenario { environment: Environment; coating: Coating; protection: Protection; steelAreaM2: number }
  export interface SteelOutcome { lossUm: number; coatingGoneAtYears: number | null; anodesUsedUpAtYears: number | null }
  export function simulateSteel(s: Scenario, years: number, values?): SteelOutcome
  export function corrosionLevel(lossUm: number, allowanceUm: number): number   // clamp(loss / allowance, 0, 1)
  ```
- Algorithm (the signature doesn't fix this). The rate at time t is:
  - (zinc intact? `exposedSteelRate`; otherwise the bare-steel rate, or the paint/tin rate for those coatings)
  - × (protection active at t? 1 − `protectedFraction`; otherwise 1)

  Zinc is intact while t < `zincCoatingLifeYears`. Sacrificial protection is active while t < `anodeLifeYears`; impressed and none are constant. The break points are the coating's end and the anodes' end, kept only when inside (0, years). Integrate exactly: sum rate(segment midpoint) × segment length over the segments. The rate is constant within each segment. `*AtYears` is the break point, or `null` if it falls beyond `years` or never happens. When zinc is gone and the scratch is protected by anodes, both multipliers still apply.
- Inputs: `years` < 0 or not finite throws `RangeError`. `allowanceUm` ≤ 0 throws `RangeError`.

- [ ] **Step 1: Write the failing tests** (spec rules: "fast-forward decades: the structure survives or it doesn't")

```ts
it('bare steel in 25 °C seawater loses 425 µm in 10 years', ...)
it('loses nothing at year 0', ...)
it('zinc protects the scratch until the zinc is gone, then the steel rusts', ...)
  // 1 mm scratch, f 0.01, seawater: loss 0 before L, then 42.5 per year; coatingGoneAtYears ≈ L from zincCoatingLifeYears
it('a tinned, scratched pier rail rusts faster than a bare one over 30 years', ...)
it('sacrificial anodes keep bare steel at 0 until they are used up', ...)
it('aluminium anodes protect nothing in fresh water', ...)                  // same loss as no protection
it('impressed current protects for the full 50 years', ...)
it('loss never decreases and has no jump at a break point', ...)            // sample 0..50 y in 0.1 y steps; non-decreasing; |loss(L+ε) − loss(L−ε)| < 1e-6 + rate × 2ε
it('reports corrosion level as loss over allowance, clamped to 0–1', ...)
it.each([-1, NaN, Infinity])('rejects years %s', ...)
```

- [ ] **Step 2: Run to confirm failure.** Run: `npx vitest run src/sim/simulate.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `simulate.ts`; complete `index.ts` re-exports**
- [ ] **Step 4: Run tests.** Run: `npx vitest run && npm run typecheck`. Expected: pass.
- [ ] **Step 5: Commit** `feat(sim): fast-forward a structure through time`

---

### Task 9: Model documentation, progress notes and full verification

**Files:**
- Create: `docs/simulation-model.md`
- Modify: `docs/progress.md`

- [ ] **Step 1: Write `docs/simulation-model.md`**

This is for AMPP's experts (spec §6, "values go to AMPP's experts"). Cover:
- Each equation in plain words with its sources (the Decisions table above).
- The four PLACEHOLDERS, and what would replace each.
- The unconfirmed pairs, and the rule that no content may use them as predictions.
- What the model leaves out: conductivity-dependent throwing distance, stifling over time, paint ageing, flow/velocity, pH, oxygen as its own variable, overprotection, Zn polarity reversal above 60 °C, and anode driving voltage versus soil resistivity.
- The gap list from science-sources (real cKit voltages, ASTM G82 Fig. 1, Pb/Cu order).

- [ ] **Step 2: Update `docs/progress.md`**

Add a Milestone 2 section: done, evidence, PLACEHOLDERS, and what's next (the shipyard mission, using `galvanicCouple` and `voltmeterReading`).

- [ ] **Step 3: Full verification**

Run: `npm run typecheck && npm test && npm run build && npm run test:e2e`
Expected: all pass, and the budgets still pass (the engine is not imported by any screen yet, so the bundle is unchanged).

- [ ] **Step 4: Commit and push; check CI**

```bash
git add docs
git commit -m "docs: simulation model notes and milestone 2 progress"
```
Merging or pushing to `main` follows the user's choice at the finish step. Once pushed, `gh run watch` on the CI run must pass.
