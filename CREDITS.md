# Credits

Every asset and third-party library shipped in Rust Coast, with its source
and licence. Project rule: shipped assets and runtime libraries use CC0, MIT,
OFL or Apache-2.0 licences only (Apache-2.0 applies to Dexie alone; its
licence text ships with the package). The optional rust checker download
also uses CC BY 4.0 image sources, approved by the owner on 25 Dec 2026. Fonts are bundled from npm packages —
nothing is fetched from a font CDN or any other external host at runtime.

| Asset | Source | Licence |
|---|---|---|
| `public/icon.svg`, and its raster copies `public/icon-192.png` and `public/icon-512.png` (manifest icons) | Drawn for Rust Coast | MIT (project) |
| `src/assets/landing/hero-coast.webp` and `src/assets/landing/hero-coast-mobile.webp` (landing hero stills) | Own render: frames of the project's own procedural 3D coast (`buildCoastWorld`), captured offline by `scripts/render-hero.mjs`; no third-party imagery | MIT (project) |
| Bricolage Grotesque (variable, Latin subset), via `@fontsource-variable/bricolage-grotesque` 5.3.2 | The Bricolage Grotesque Project Authors, https://github.com/ateliertriay/bricolage | SIL Open Font License 1.1 |
| Atkinson Hyperlegible (400 and 700, Latin subset), via `@fontsource/atkinson-hyperlegible` 5.3.1 | Braille Institute of America, https://www.brailleinstitute.org/freefont | SIL Open Font License 1.1 |
| Phosphor Icons (List, SpeakerHigh, SpeakerSlash, CaretLeft, CaretRight, CaretUp, CaretDown, and the landing page's Anchor, ArrowRight, BatteryCharging, ChatCircleText, CheckCircle, Clock, Coins, DownloadSimple, Drop, FileArrowUp, Flask, GraduationCap, Lightbulb, Notebook, ShieldCheck, Sparkle, UploadSimple, WifiSlash; bold weight), via `@phosphor-icons/react` 2.1.10 | Phosphor Icons, https://phosphoricons.com (source: https://github.com/phosphor-icons/react) | MIT |
| Sound cues (knock, click, coming-soon knock, chime, canoe slosh, gull call) | Synthesised in code by `src/audio/cues.ts`; no sound files | MIT (project) |
| Three.js 0.180.0 (`three`), loaded only for the landing page's 3D miniature; all geometry is procedural code in `src/app/landing/CoastScene3D.tsx`, with no model or texture files | Three.js Authors, https://threejs.org (source: https://github.com/mrdoob/three.js) | MIT |
| React and ReactDOM 19.3.1 (`react`, `react-dom`) | Meta Open Source, https://github.com/facebook/react | MIT |
| Dexie 4.4.7 (`dexie`) — the IndexedDB wrapper behind all on-device storage | Dexie.js contributors, https://github.com/dexie/Dexie.js | Apache-2.0 |
| KAPLAY 3001.0.19 (`kaplay`), loaded only for the six games and the ending | KAPLAY contributors, https://github.com/kaplayjs/kaplay | MIT |
| Voyage scene art (`src/game/voyage/art.ts`: ship's lab, cups, crew, ship, harbour) | Drawn in code for Rust Coast. Composition follows a Gemini-generated reference image supplied by the team; that image is not shipped | MIT (project) |
| Foundry scene art (`src/game/foundry/foundryScene.ts`: workshop, test tubes, dancers, jar) | Drawn in code for Rust Coast | MIT (project) |
| Electrical bay scene art (`src/game/bay/bayScene.ts`: bay, oranges, meter, beacon, real cases) | Drawn in code for Rust Coast. The bay's layout follows a Gemini-generated reference image supplied by the team; no part of that image is included | MIT (project) |
| Market scene art (`src/game/market/marketArt.ts`, `marketScene.ts`: stall, strip, magnifier, can, liner, friends picture, badge) | Drawn in code for Rust Coast | MIT (project) |
| Studio scene art (`src/game/studio/studioArt.ts`, `studioScene.ts`: studio, spoons, dishes, close-up, practice plate, stamp) | Drawn in code for Rust Coast | MIT (project) |
| Plating floor scene art (`src/game/plating/platingArt.ts`, `platingScene.ts`: floor, bath, penny, battery, ring, stray current, railway and pipe) | Drawn in code for Rust Coast | MIT (project) |
| Summer ending art (`src/game/ending/endingArt.ts`, `endingScene.ts`: harbour, flags, job board and ten job pictures) | Drawn in code for Rust Coast | MIT (project) |
| Workbox Window 7.4.1 (`workbox-window`, pulled in by `vite-plugin-pwa`'s register module for the service-worker update prompt) | GoogleChromeLabs, https://github.com/GoogleChrome/workbox | MIT |

## Optional download: the Field Scan rust checker

Not in the core app, the PWA precache or the portable file. It is served
from `public/fieldscan/refit-robust-dev-20261225/` and stored on a device
only after a person taps Download in Field Scan (docs/fieldscan-release.md).
The owner approved CC BY 4.0 sources for this download, including for public
release (25 Dec 2026); that approval covers only the items below.

| Item | Source | Licence |
|---|---|---|
| Rust checker model `model.onnx` (version `refit-robust-dev-20261225`, SHA-256 `9f54c738…c3563`): MobileNetV3-Small backbone from the team's v1 model with a refitted head; byte-for-byte copy of the supplied development candidate | Trained by the team on the image sources listed in the next rows (resizing and training augmentation only; no images are redistributed) | Weights released with the project under the owner's approval. **Open owner item:** confirm the notice for the upstream ImageNet-pretrained MobileNetV3-Small weights before public release. |
| Training and validation images: VDOT bridge corrosion photos | Eric Bianchi and Matthew Hebdon (2021), *Corrosion Condition State Semantic Segmentation Dataset*, University Libraries, Virginia Tech, DOI 10.7294/16624663.v2. The publisher asks users to also cite the journal article, *Development of Open-source Collaborative Structural Inspection Datasets*. | CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/ |
| Training and validation images: DefectAtlas-20 | Ricardo Buettner, Leopold Fischer-Brandies, Lukas Pasold and Luca Eisentraut (2026), *DefectAtlas-20: A Real-World Image Dataset for Joint Material and Surface-Condition Classification*, Zenodo, DOI 10.5281/zenodo.21719370 | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| Training and validation images: DOES | Michael Schäfer and Ulrike Faltings (2023), *DOES - Dataset of European scrap classes*, version 1.0, Zenodo, DOI 10.5281/zenodo.8219163 | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| Training and validation images: Wood Species Dataset | Panagiotis Barmpoutis (2019), *Wood Species Dataset*, version 1, Zenodo, DOI 10.5281/zenodo.2545611 | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| Training and validation images: Beach microplastic images (non-augmented patches only) | Javier Lorenzo-Navarro, Modesto Castrillón-Santana, Fiamma Mesa Santana and Edwin Ortiz Campos (2026), *Beach microplastic images*, Zenodo, DOI 10.5281/zenodo.19367415 | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
| ONNX Runtime Web 1.22.0 (`ort.js`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm`), unmodified files from the `onnxruntime-web` npm package; not an app dependency | Microsoft Corporation, https://github.com/microsoft/onnxruntime | MIT. The licence, the upstream third-party notices and the npm package record ship beside it in `licences/` and are downloaded with it. |

## Not shipped: earlier Field Scan model work

Nothing below is in any build output or download. See docs/fieldscan-model-v1.md.

| Item | Source | Licence / status |
|---|---|---|
| Field Scan test fixtures (`e2e/fixtures/fieldscan/`) | Procedural images drawn by `scripts/fieldscan/make_fixtures.py`; no photographs | MIT (project) |
| Field Scan v1 FP16 model weights (historical record only; no longer runs) | Team-trained; VDOT bridge corrosion dataset (Bianchi and Hebdon, 2021, DOI 10.7294/16624663.v2, CC0) and other sources | **Not cleared for redistribution**: legacy source original-image provenance unresolved. Not in this repository. |
| External evaluation sets used by the team (not redistributed) | RealCDW subset (Ilangakoon, Sirimewan and Arashpour, DOI 10.5281/zenodo.24356219); Corrosion in Industrial Complexes in Ostrava (Frič, DOI 10.5281/zenodo.11235637) | CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ |
