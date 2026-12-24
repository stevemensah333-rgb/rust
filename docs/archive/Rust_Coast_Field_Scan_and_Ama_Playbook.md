> **Archived 24 December 2026.** Historical record only. The current product specification is [product-spec.md](../product-spec.md).

# Rust Coast — Field Scan and Ama
## Implementation plan, dataset register, model validation and copy-ready AI prompts

**20 December 2026 | Owner-directed scope addition**  
Source of truth: [Rust Coast V3.1 Project Proposal](Rust_Coast_V2_Project_Proposal.md), [AGENTS.md](../../AGENTS.md), [CLAUDE.md](../../CLAUDE.md).  
This is a development specification, not evidence that the model has been trained or validated.

**V3 alignment (22 December 2026):** Use [V3 refinement playbook](Rust_Coast_V3_Refinement_Playbook.md) for product integration. Existing dataset, training, validation and optional pack prompts remain valid. Field Scan links to the same official experiment ID/current attempt as town, catalogue or assignment; it does not create its own lab or mark completion. Ama reads shared contextual events; notebook uses the same records. No change to the model gates. V3 supersedes conflicting legacy navigation/missions or visual prescriptions.

**V3.1 game-first update:** Field Scan is a tool of the centralized expedition hub and optional field assignments. One stable scoped task record/projection links confirmed actual field observations (or clearly labeled manual/curated alternatives); never increases official investigation count. No camera or ML gate. Ama offers short contextual briefing, preparation, prediction, observation, reveal and explanation prompts; avoid answer spoilers or a dense reference sidebar. Keep model/dataset rights, evaluation, pack and privacy gates unchanged. Reference science remains accessible on demand and in teacher views. See the V3.1 proposal and refinement prompts C16/A19/C08.

## 1. Product decisions

**Field Scan** is a local, photo-based corrosion investigation inside the interactive field notebook. A learner selects/captures a photograph, crops a relevant metal area, records context (known material, visible pits, coatings, exposure, contact between dissimilar metals), receives a tentative visual finding from a trained model when installed, compares curated examples, and chooses an official lab. Keep manual identification available everywhere, including the existing portable HTML.

**Ama** is a deterministic, offline adaptive field companion. She responds to experiment state, predictions, evidence, mistakes and requested hints with educator-reviewed content; she can guide Field Scan and summarize class misconceptions. She is not a general-purpose chatbot or a local LLM. No external AI APIs, runtime generative explanations, student data transmission, or automatic grades.

### Release stages

| Stage | What it actually does | Acceptance |
|---|---|---|
| A — Manual Field Scan | Local photo import, optional camera, crop/inspect, structured observation guide, notebook record, relevant lab | Works offline with no model; manual path always available |
| B — Genuine ML rust detector | Recognizes a visibly rusty metal surface versus no visible rust, with hard-negative/other examples and a separate abstain outcome | Real trained and independently evaluated model; uncertain results shown as uncertain |
| C — Expanded visual-pattern classifier | If sufficient verified labels exist, distinguish widespread rust-like appearance, localized pit-like damage, copper patina-like or silver tarnish-like appearance | Per-class real holdout validation, no claim to determine hidden mechanisms |
| D — Contextual investigation | Combine tentative image result, student context and Ama's reviewed explanations; recommend an official lab and collect evidence | Traced scientific explanations and learner control; no definitive engineering diagnosis |

Stage A and Ama are useful even if the ML gate fails. Stage B is an actual AI component; Stage C is optional, not a promise. Galvanic and crevice corrosion are mechanisms often requiring material/environment/contact information; image-only predictions must not diagnose them. Coatings, rust-colored paint, bricks, soil, dirt, reflections, shadows, wet surfaces and natural patina can be confounders. No prediction that a structure is safe, unsafe, fit for service or repairable from a photograph.

The existing 5 MB core/PWA/standalone and 500 KB gzipped first-screen JS limits remain. An **optional Field Scan model pack** is separately versioned, downloaded from the same approved static origin only after explicit opt-in or distributed by USB as a separate supported package. Measure the entire pack (weights + runtime JS + WASM/assets), not weights alone. Core startup must not fetch it or require it. No CDN/API/cloud at inference. Offline-ready labels must reflect actual local files; a model that cannot initialize in file:// is not called portable. The core standalone retains the manual guide and Ama; do not break its single-file promise to embed a large model. Separate offline model-enabled distribution is a stretch if verified. Proposed pack transfer target <=10 MB (prefer smaller), benchmark before adoption; publish actual size, not a promise. If standard runtime is too large, evaluate reduced/custom operator runtime or simpler model, or ship no ML pack. No silent relaxation of core budgets.

## 2. Dataset sourcing and rights

These are candidate listings, not audited or approved training corpora. Do not scrape arbitrary web/image-search results. Do not download everything blindly; inspect source documentation, version, access, class labels and licence. Use an approved development environment with enough storage and network, never a student's browser. Keep raw images, large model checkpoints and keys out of public Git history. Obtain explicit owner/contest permission for sources incompatible with the current asset policy; CC BY 4.0 is not CC0, MIT or OFL. Verify underlying image provenance, training permission and downstream weight/asset redistribution rights independently; include attribution/changes as required. No assumption that all uploaded third-party images are correctly licensed.

| Candidate | Listing and use | Known caveat |
|---|---|---|
| ICDT Corrosion | https://universe.roboflow.com/icdt-xht79/corrosion-v1cb1 — listing ~4,255 images, 20 overlapping detection classes incl. pitting, crevice, galvanic, severity and clean | CC BY 4.0 listed; mixed labels, possible duplicates/aggregated datasets, unknown label quality. Crop validated annotated objects only after grouping by original photo/asset. Not all classes map to our task. |
| JNMP Corrosion Dataset V2 | https://universe.roboflow.com/jnmp/corrosion-dataset-v2 — listing 150 images, four detection labels: crevice, galvanic, pitting, uniform | CC BY 4.0 listed; small, unclear provenance/independence and class counts. For audited visual-pattern candidates, not unquestioned mechanism truth. |
| Rios, Netto & Roehl (2023), Mendeley | https://data.mendeley.com/datasets/kcyn4nhv2c/1 — 1,024 field photos, subset 35 with sparse patch annotations; DOI 10.17632/kcyn4nhv2c.1 | CC BY 4.0 listed; complete archive ~2.06 GB, labeled subset ~251 MB. Segmentation/patch annotations are not per-type labels; start with targeted sample or subset. |
| Purdue University, Atha/Jahanshahi/Qian (2020) | https://data.mendeley.com/datasets/tbjn6p2gn9/1 — DOI 10.17632/tbjn6p2gn9.1, image-based corrosion detection | CC BY 4.0 listed; inspect actual files, labels and terms before use; no verified image count here. |
| Ostrava industrial complexes | https://zenodo.org/records/11235637 — listing 105 high-resolution corrosion images/masks, 384.4 MB | Confirm licence at record/download; do not assume. Useful localization/held-out source if rights and specimen separation permit. |
| Steel Reuse | https://universe.roboflow.com/steel-reuse/steel-reuse-corrosion — corroded/healthy steel classes | CC BY 4.0 listed; site reports differing source/version counts; audit image provenance and duplicate augmentation. “Healthy” must become “no visible rust in crop,” not safety. |
| Rust 2.0 | https://universe.roboflow.com/fh-poh0j/rust-2.0-nhzim-kerel — listing ~4,170 segmentation images | CC BY 4.0 listed; no published dataset version on listing as reviewed; confirm actual accessible export, rights and labels. |
| Wikimedia Commons | https://commons.wikimedia.org/wiki/Category:Pitting_corrosion and relevant categories | Check individual file licence, captions, trustworthy provenance; exclude diagrams/synthetic images from real-photo evaluation. |
| AMPP / owner photographs | Ask challenge organizer/AMPP student chapter for approved labelled photos; capture permitted safe, everyday examples in Ghana | Best for context and independent testing. No approaching unsafe structures, trespass, people/identifiers, private addresses or metadata disclosure. Written permission if third-party photos. |

### Dataset manifest

Maintain a machine-readable CSV/JSON outside production bundle with one row per source image and per derived crop linked to its parent: asset ID, source URL/version, original filename/hash, perceptual hash, licence/provenance and attribution, permission status, specimen/scene/group ID, original label, reviewed target label, annotation geometry, reviewer status, split, derivation/augmentation, and exclusion reason. Dataset card records sources, counts per class/source/group, label map, known biases, rights, intended use and exclusions. Do not fabricate labels, counts or permissions.

### Label taxonomy and acquisition

- V1 supervised labels: `visible_rust` (visible iron/steel rust-like region), `no_visible_rust` (confirmed metal crop, no visually apparent rust), and `other_or_lookalike` (nonmetal/ambiguous appearance, if sufficiently reviewed). A low-confidence/poor-quality **unable to classify** outcome is a separate decision, not just a catch-all learned class. If a third class cannot be labelled reliably, use binary model with separate negative/out-of-domain evaluation and reject workflow.
- V2 optional visual labels after expert review: `widespread_rust_like`, `localized_pit_like`, `copper_patina_like`, `silver_tarnish_like` only where the photographs and metadata justify. Allow ambiguous, mixed and insufficient-context cases; exclude from single-label training or define a separate multi-label study. Mechanistic labels remain contextual learning prompts rather than definitive visual classifications.
- Curate hard negatives (clean/coated metal, reddish paint, brick, dirt, wood, orange reflections, non-metal scenes). Include varied phone lighting/distance, backgrounds and material types, not class-specific backgrounds. Validate crops at actual input resolution.
- Human/educator review is essential for ambiguous labels. AI-assisted tagging may triage candidates but cannot promote unverified predictions to ground truth. Synthetic images only optional training augmentation after real baseline; never validation/test and never masquerade as real.
- Proposed starting target 100–300 distinct real reviewed specimen groups per core class where possible, with at least 20–50 independent real examples per class in final evaluation; obtain more if diversity is poor. These are planning targets, not a guarantee or minimum standard for a reliable model. Report actual counts and uncertainty; reduce class scope if sparse.

## 3. Reproducible model development

### Step-by-step work packages

1. **Baseline and permissions:** inspect actual Rust Coast repository, data schema, PWA/single-file and tests; separate training folder from app. Confirm rights and sources. In parallel design Field Scan manual UI and Ama content on stable interfaces.
2. **Inventory before downloads:** inspect each candidate version and sample/annotation structure, class counts and actual size. Only proceed with source-approved, useful images. Write a manifest and download scripts with versioned checksums and resumable caching; no credentials in code. Use authorized Colab/local GPU/CPU training environment, not Arena preview.
3. **Curate and split:** normalize/crop with label provenance, deduplicate exact and near duplicates across datasets, group same original/specimen/photo/sequence before split, manually review representative and ambiguous examples. Split by group and where feasible source; e.g. 70/15/15 train/val/test only if sufficient independent groups. Keep Ghana/local external blind photos out of selection and training. Train-only augmentation after splits. Check no leakage or identical augmented variants crossing splits.
4. **Train baseline:** Python + pinned TensorFlow/Keras or PyTorch. Compare tiny simple baseline against transfer learning with pretrained MobileNetV3Small/MobileNetV2 at 160 or 224 px RGB, frozen backbone + small classifier head, then limited fine-tune if validation improves. Verify pretrained weight rights. Class imbalance weighting and moderate realistic train-only augmentation; fixed seeds recorded, early stopping, validation-based best checkpoint. No custom model from scratch needed. Use actual CPU/GPU run or provide reproducible notebook/commands for owner; clearly state if not executed.
5. **Quantify performance:** use validation for threshold/calibration (temperature scaling if useful, not false confidence), report confusion matrix, per-class precision/recall/F1, macro F1, class counts and uncertainty, rejection/coverage, hard-negative false positives, unknown/blurred/cropped/wet/lighting errors, independent held-out source. Freeze model and thresholds before final blind test. Never tune on test set; if touched, create new untouched test. Proposed pilot gate: visible-rust class precision and recall each >=0.80 on independent real examples, clearly report denominators/intervals, acceptable hard-negative false positives and rejection behavior approved by owner/educator. This is a provisional product target, not evidence of robust diagnostic accuracy. If not met, narrow/retrain or ship manual only. Extended classes need their own per-class validation and scientific review.
6. **Optimize/export:** freeze best checkpoint; export small ONNX or TensorFlow.js (pick the better tested option, not both by default). Try float and quantized candidate; for CNN ONNX static INT8 calibration can use train/validation data, not test; validate exact operator support/preprocessing and accuracy/score parity. Compare final metrics and full web runtime footprint/latency; choose lowest viable artifact. Target low-end interaction ~1–2 s inference after loading where feasible, test real hardware; no promised performance without measurement.
7. **Ship auditable model pack:** model weights, fixed class IDs and human labels, model version/hash, required input dimensions/channel order/normalization, output type/logits/score interpretation, thresholds + version, runtime version, licence/attribution, intended use/limitations and metric report. Same preprocessing in Python and browser; EXIF orientation where supported, RGB, crop/resize, no hidden network. Provenance separate from student records. Include integrity verification but no claim checksum authenticates malicious files. Only app-approved model packs; do not execute arbitrary code from user files.
8. **Integrate in web:** optional model provider behind stable interface (manual-only and trained local providers), explicit install/remove/status, local cache/service worker integration for same-origin assets, lazy dynamic import only when enabled. Store optional pack separately from core checks, request only on explicit installation; pause WebGL scene and use CPU/WASM on capable browser or worker where practical, avoid GPU contention. Handle unsupported device, no camera permission, invalid/oversized files, low memory, offline uninstalled, cancellation, uncertain result and fallback. File picker always available; camera requires supported secure context/permission, no required camera. The manual path works without it.
9. **Persist notebook:** Field Scan entry includes learner ID if local profile, observation notes, optional image (opt-in resized/compressed bound, no EXIF; no default full-resolution storage), context, suggested visual label(s), uncertainty, model version, selected lab and learner correction/reflection. Never auto-confirm a finding or score it as verified truth. Provide deletion and explicit optional photo inclusion in exports and clear backup-size impact. Keep .rustcoast legacy compatibility, migrate existing supported backups and default backups do not include raw photos unless explicitly requested. Teacher result exports default to learning evidence, not photos; no automatic sharing.
10. **Acceptance:** browser/PWA + portable core offline tests, real ML inference on known fixture with expected preprocessing parity, invalid/unavailable/uncertain paths, model install interruption/integrity/version/removal/eviction, no requests during scan, device latency and bundle size, capture/file, keyboard/touch, screen-reader result, privacy and save/restore. Test real photos not just mock JSON. Label mock preview and hide model availability until trained and validated. Release manual if pack fails. Update docs/progress.md, model card and CREDITS.md; small verified commits to main.

Training requirements: keep exact package lock/requirements, run config, random seeds, dataset manifest digest, split manifest, class map, logs, model hashes and evaluation report. Put scripts and small metadata in `ml/field-scan/` (proposed, adapt to repo); large raw/train artifacts stay ignored outside repo or approved external storage. `src/features/fieldScan/` and `src/features/ama/` are proposed app boundaries; use current naming conventions. Python never shipped to students.

### Useful technical references

- Keras transfer learning: https://keras.io/guides/transfer_learning/
- Keras MobileNet: https://keras.io/api/applications/mobilenet/mobilenet_models/
- ONNX Runtime Web: https://onnxruntime.ai/docs/tutorials/web/
- ONNX Web asset deployment/conditional imports: https://onnxruntime.ai/docs/tutorials/web/deploy.html
- ONNX quantization: https://onnxruntime.ai/docs/how-to/quantization.html
- TensorFlow.js transfer learning tutorial: https://codelabs.developers.google.com/tensorflowjs-transfer-learning-teachable-machine
- Google Teachable Machine: https://teachablemachine.withgoogle.com/ (fast pilot only; audited splits and reproducibility still required)

## 4. Ama offline adaptive tutor design

Build the companion on a pure, deterministic TypeScript rules layer, not on arbitrary LLM prompts. Use typed source-backed content and stable rule IDs with source, trigger, explanation, hint level, cooldown and feedback action. Use shared events from actual lab domain (prediction, invalid configuration, trial complete, wrong answer, evidence mismatch, repeated attempts, requested hint, completed explanation; Field Scan manual/model result and context). Do not infer emotional/mental state or characterize intelligence. Never reveal a full answer before an appropriate scaffold unless requested after effort, and always allow accessibility help.

Hint ladder: 1 focused observation question → 2 clue/concept → 3 explanation and next action; student can skip/mute/reopen. Examples: an invalid disconnected Fruit Juice meter asks what closes the metallic pathway; a reversed reading prompts polarity reasoning; reddish deposit on iron in Experiment 2 prompts the learner to distinguish copper deposit from rust; Poly Coat prompts oxide versus polymer; Field Scan asks whether there is a known second metal rather than inventing galvanic corrosion diagnosis. Each shipped experiment needs a small curated set of event-specific hints and misconception feedback. No scoring by AI-generated text.

UI: small companion presence at meaningful moments/Help button, not an always-open chat panel. Context-sensitive suggested questions, short two/three-line responses, “why?” and “show another hint,” dismissible and visible focus. Optional read-aloud uses existing device voices with text always present; do not assume offline voice. Lower-motion/static portrait, no mandatory voice or rigged character. Store hint state and preferences locally with backward-compatible migration; teacher aggregates misconception tags/question outcomes from actual imported evidence, not inferred personality. No personal data or photos leave device. Clearly describe Ama as adaptive offline tutor (rule-based, not generative AI); Field Scan is actual learned vision model only after validation.

## 5. Suggested schedule and priority

Today is Dec 20, 2026; contest submission Jan 4, 2027 23:59 UTC. First verify current core status; this plan is optional expansion, not a new critical path. Work on dataset audit and UI/rules in bounded increments while the required labs/teacher/offline gates are being completed if time permits. Do not begin expensive training/ML integration at cost of minimum three official labs. Target audit and manual/assistant prototype in 1–2 days, train/evaluate after rights/labels clear, integrate one approved model only if test/device/size gate passes. Time estimates depend on dataset permission, compute and actual quality. Freeze features before Dec 31; defer expanded classes or model pack if not validated. A manual photo investigation might still be useful and potentially eligible for the photo-based bonus; no guaranteed judging points.

## 6. Copy-ready Codex / Claude Code prompts

Send the prompts in order. Provide the current repository, V2.2 proposal and this file as context. Codex may implement and run code where tools permit; Claude Code can review or implement equivalent tasks. Don't assume either has GPU or Internet access; if blocked, ask for the minimum user action (such as downloading an approved archive or running a Colab notebook) and deliver reproducible commands. No public dataset uploads or access tokens in prompts/code.

### ML-01 — Codex: repository baseline and isolated ML workplan
```
Read Rust Coast V2.2 proposal, docs/Rust_Coast_Field_Scan_and_Ama_Playbook.md, AGENTS.md, CLAUDE.md, README and progress.md. Inspect current main, existing backup schema, routes, Three.js, storage, offline builds and test coverage. Do not replace or regress working functionality. Determine actual available Python, network, CPU/GPU, storage, package installation and CI constraints. Record baseline commit, tests/build sizes and unresolved issues. Propose an isolated ml/field-scan/ training folder with pinned environments, manifests, scripts, logs, artifact ignore rules, and stable manual/model provider UI contract. Keep training dependencies and assets out of app runtime. No downloads before a rights/source audit. Make the workplan implementable in narrow verified commits.
```

### ML-02 — Codex/Claude: source and licence audit
```
Collect a candidate dataset register from the exact links in section 2 of the playbook: ICDT, JNMP, Mendeley Rios/Netto/Roehl, Purdue, Ostrava, Steel Reuse, Rust 2.0, Wikimedia, AMPP/owner photos. Inspect source/version, published licence/attribution, underlying image provenance, actual access/export, annotation format, class counts, file sizes, duplicate/augmentation risks and whether visual labels map to our V1 rust/no-visible-rust/other task. Verify rights for training and redistribution of any dataset, model weights or shipped examples; CC BY is not automatically allowed by project asset rules. Request approval where necessary. Exclude uncertain sources rather than assume rights. Deliver a ranked source register, estimated download/storage budget, and a minimal approved dataset acquisition plan. Do not download restricted or very large unapproved sources or publish raw data.
```

### ML-03 — Codex: acquire approved image datasets
```
After owner approves source register, write resumable Python acquisition scripts for only approved versions; use publisher/API-supported access, local inputs if network unavailable, checksum/version verification, bounded storage and secure environment variables for any API key (never commit). Extract safely, list actual image and annotation counts, preserve original licences, author attribution and provenance. Create manifest CSV/JSON with unique image/source IDs, parent ID, specimen group, version/URL, exact/perceptual hashes, label, licence, permission, review status and exclusion reasons. Save datasets outside public git and production directories; add ignore rules. Report actual downloads, failures, unavailable files and class distribution. Do not generate training data labels from filenames or guessed image content without review.
```

### ML-04 — Codex/Claude: curate classes and review samples
```
Audit approved images, their annotations and sample quality. Define reviewed target label map: visible_rust, no_visible_rust on metal, and other_or_lookalike only if sufficiently labelled. "Unable to classify" is an explicit reject state, not a claim of visual truth. For detection datasets crop annotated surface regions, link all crops to parent and keep provenance. Remove invalid/conflicting/unreviewable labels, diagrams, watermarks that leak class, near duplicates and inappropriately sourced data. Include realistic hard negatives: dirt, brick, reddish paint, wood, wet/shadowed clean metal and reflections. Generate contact sheets and a simple review CSV so a corrosion educator can approve ambiguous samples. Do not infer galvanic/crevice mechanisms solely from a photo; never turn AI predictions into authoritative labels. Provide actual counts, group diversity and exclusions. If V2 classes are sparse, stay with V1.
```

### ML-05 — Codex: group-aware dataset splits and leakage checks
```
Build deterministic group-aware splits from reviewed manifest: original image/specimen/scene/source groups, exact and perceptual duplicate clusters, same sequence/crop/augmented parent kept together. Train/validation/test (e.g. 70/15/15 only if feasible), class balance and source holdout; keep owner's Ghana real field photos in a separate untouched external test set. Prevent data leakage BEFORE augmentation; any calibration/threshold fitting uses validation or training, never held-out test. Generate small contact sheets per split, class/group/source stats, split hash, overlap assertions and unit tests. Explicitly flag insufficient classes, label uncertainty and source/background shortcuts. Use reasonable targets in spec; report actual counts, not invented numbers.
```

### ML-06 — Codex: train a reproducible baseline
```
Create a pinned Python training project or Google Colab notebook that uses the approved manifest and group splits. Compare a small baseline and pretrained MobileNetV3Small/MobileNetV2 transfer learning (RGB crop 160/224 px, resize policy recorded, frozen backbone/small head then selective fine-tune if validation improves). Verify pretrained weights' rights; use class weights if needed, realistic train-only augmentation, recorded seeds, early stopping and best validation checkpoint. Do not use test samples for fitting or decisions. Record hyperparameters, loss/accuracy curves, data/split hashes, run logs, model checkpoints outside Git, compute/device and environment. Execute actual training if possible, otherwise provide exact runnable notebook with one clear user step and report NOT TRAINED. Never create random fake weights or fake metrics.
```

### ML-07 — Claude Code: independent evaluation and acceptance gate
```
Independently audit the actual trained artifact and dataset manifests. Check leakage, class counts, class-label correctness, overfitting and preprocessing. Use validation to select thresholds and calibrate scores if useful; separately report confusion matrix, per-class precision/recall/F1, macro F1, rejection coverage, false positives on hard negatives, and real external holdout results, with denominators/uncertainty. Freeze model/threshold before final untouched test. Proposed V1 pilot: visible-rust precision and recall >=0.80 on independent real examples, plus acceptable OOD rejection and reviewed errors; don't claim engineering-grade diagnosis. Demonstrate failure/ambiguous examples and note sample size. If gate fails, narrow classes, gather reviewed examples or keep Field Scan manual. No tuning on final test, no fabricated results. Provide model card and GO/ADJUST/STOP recommendation.
```

### ML-08 — Codex: compress, export and verify actual model
```
Export the approved model to a browser-compatible format (choose ONNX or TensorFlow.js, verify converter/library compatibility). Evaluate float and small quantized candidates; for ONNX CNN try static INT8 calibration with approved train/validation examples only, then compare final-model outputs and accuracy without tuning on test. Verify exact preprocessing, shape, RGB order, normalization, class order, output score/logit conversion, operator support, thresholds and numerical parity between Python and JS using known fixtures. Measure full downloadable model + JS + WASM runtime footprint, not weights alone. Aim optional pack <=10 MB and ~1–2 s low-end inference after load where feasible, note actual sizes/latencies. Export immutable model version/hash, input/output manifest, labels, thresholds, rights/attribution, model card. If unsuitable, choose smaller supported variant or do not ship.
```

### ML-09 — Codex: implement Field Scan provider and optional pack
```
Integrate the real exported model into existing Rust Coast behind a typed local ScanProvider interface and manual fallback. Manual mode always works without installation. Model pack is opt-in, separate lazy same-origin static assets, no CDN/API, explicit size/install/progress/cancel/remove/status, checked version/hash, offline cache, eviction/retry and unsupported-browser handling. Do not count as offline-ready until assets are verified present and runtime initialization succeeds. Use local CPU/WASM or suitable browser runtime, worker if verified, no WebGPU dependency; pause unnecessary Three.js render during scan. Do not load runtime or weights on app startup. Do not import arbitrary executable model packages. Core PWA and single-file HTML must remain <5 MB, JS <500 KB gzip; portable core uses fully functional manual mode. Separate model-enabled portable package only if genuinely tested. Build model/unavailable/reject states, no fake inference.
```

### ML-10 — Codex: photo workflow, notebook and backups
```
Wire the selected Arena Field Scan UI to actual local file import and optional camera (secure context/permission; file picker always available), safe image decoding/resizing/crop, inference, manual guide and context questions. Validate supported MIME/decode, size/pixel limits, orientation and malformed input; discard original metadata and revoke temporary URLs. No uploads; no faces/identifiers or exact location collection. Result is a possible visual finding, not structural safety or definitive mechanism. Reject poor/uncertain/nonmetal input and allow manual observation regardless of model. Save structured observations/context/model version/learner correction/related lab locally. Photo retention is opt-in, compressed/size-bounded, deletable. Preserve legacy .rustcoast backups; default exports exclude raw photos, explicit photo inclusion and size disclosure if supported. Teacher exports default to learning evidence, not images. Write migration, save/restore, privacy and invalid input tests.
```

### ML-11 — Codex: Ama rules and content
```
Implement Ama as an offline adaptive rule engine in pure TypeScript, not a generative chatbot. Source-backed typed hints per shipped experiment and Field Scan. Inputs: prediction, actual valid/invalid action, trial completion, evidence mismatch, misconception/quiz answer, repeated attempts, explicit hint request, scan result/context. Output a short reviewed message with stable rule ID, severity/priority, cooldown, hint level, optional next action and relevant lab. Three-step hint ladder: observation question, concept clue, explanation. Do not infer emotion/intelligence or automatically grade reflections. Add no cloud API or local LLM. Handle dismissal, mute, reset/resume, no duplicate unsolicited hints, accessibility, offline persistence and current session isolation. Review examples against guide before marking complete. Unit-test each rule, conflicting priorities, progression, no-hint state and backward-compatible storage. Integrate selected Arena UI without rewriting core lab logic.
```

### ML-12 — Codex/Claude: adaptive teacher insights
```
Add lightweight deterministic teacher insights using objective imported evidence and misconception tags rather than generative AI. Show class counts per concept, common wrong answers/hints and suggested reviewed discussion/lesson links. Handle missing data, multiple attempts and empty class without inventing conclusions; no learner profiling or live sync. Use existing teacher import/export contracts and compatible data versions, no photographs or personal data by default. Test known class fixtures, aggregation, deduplication, local-only offline mode and clear wording. Review for educational fairness and scientific correctness.
```

### ML-13 — Codex: end-to-end browser and device verification
```
Test real trained model (not mock) with identical fixed known fixture preprocessing in Python/browser, local install, offline restart/inference, interrupted and corrupted pack, removal, no model, model unavailable, low-confidence/unknown, malformed/oversized photos and denied camera. Check manual guide and Ama on portable file:// with no connection, and PWA after verified cache. Measure actual core/pack download sizes, browser inference latency on low-end laptop/phone if available, memory and rendering after repeated scans. Assert no third-party requests, no photo upload, old .rustcoast compatibility, no app startup ML runtime, keyboard/touch/screen-reader accessibility. Run typecheck, Vitest, build and relevant Playwright tests. Report PASS/FAIL/NOT TESTED with evidence. Fix blockers or ship manual-only; never claim model availability from Arena mock.
```

### ML-14 — Claude Code: final science, rights and release review
```
Independently review Field Scan and Ama against proposal, model card, source/label register, human approval, tested artifact and existing core requirements. Inspect model rights/training provenance, held-out real test, actual outputs/calibration/abstention, diagnostic wording, student photo privacy, .rustcoast migration, teacher evidence and UI accessibility. Confirm no mandatory network, optional pack boundary, measured sizes, offline and portable core, no regressions and no false competition claims. Report blockers and release recommendation; defer unverified model/advanced class recognition. Update docs/progress.md, README, CREDITS.md and model card with actual results. Commit only verified changes to main in small reversible commits; do not push raw datasets, secrets or big unapproved artifacts.
```

## 7. Additional Arena.ai prompts (append to the 52-prompt core playbook)

Use these in a continuing Arena session with the V2.2 proposal and companion doc. Can prototype the manual path and Ama while data is being audited. Arena should not invent a trained model, accuracy or scientific result: if real provider unavailable, explicitly mark a sample as a mock and disable recognition in the release until integrated.

### FS-A01 — Field Scan navigation and product design
```
Extend the existing Rust Coast V2 website and student field notebook with a new Field Scan entry. Do not redesign the landing page or remove any working feature. Make Field Scan feel like an original scientific expedition tool, not a generic photo upload form. Use approved harbor/paper/ink, typography and restrained notebook panels. Add landing/explore/notebook access, a concise purpose, Start a scan and manual identification path. The flow is photo → inspect selected area → record context → possible visual finding → compare field reference → relevant lab → save observation. Show the manual path fully functional without an AI model and clearly disclose feature availability. Keep direct official lab and teacher navigation, .rustcoast backup, responsive and keyboard access. No third-party images or runtime cloud requests.
```

### FS-A02 — Offline camera/import and inspection UX
```
Build the Field Scan capture and inspection screen using browser-native local file picker, optional camera permission where supported, local preview, crop/zoom/rotate and a clear selected surface. Use accessible HTML controls and a touch-friendly viewport; no drag-only interaction. Provide states for photo absent, camera denied/unavailable, file invalid/too large, poor quality, canceled, and ready to inspect. No upload endpoint, external service, default geolocation or automatic storage. Use local in-memory image data; interface with the repository agent's safe photo preprocessing adapter, don't invent a backend. Make all controls functional in preview where possible, preserve existing shell and mobile behavior.
```

### FS-A03 — Recognition result and contextual investigation
```
Design a Field Scan results interface that consumes the actual local ScanProvider result supplied later. Show tentative visual finding (visible rust / no visible rust on selected surface / other or unable to classify), model status/version, uncertainty, learner correction and observations; do not claim a metal is structurally safe or diagnose galvanic/crevice mechanism from image alone. If model is absent, use manually selected visual clues; any preview mock explicitly labelled example and never used as real result. Ask concise context questions about material if known, widespread vs localized pits, coating, moisture/salt exposure and contact with dissimilar metals, with unknown permitted. Ama offers a source-backed explanation and recommends a relevant completed official lab. No fake confidence percentages, no generated chemistry, no real repair prescription. Provide Try another scan and Save to notebook, keyboard/2D accessible.
```

### FS-A04 — Illustrated manual guide and field notebook records
```
Build a lightweight offline visual identification guide within Field Scan: compare source-approved examples or original clearly labelled diagrams for widespread rust-like surface, localized pit-like damage, copper patina-like, silver tarnish-like and lookalikes. Distinguish visual pattern from corrosion mechanism. Add short observation prompts and questions, accessible alternatives, uncertainty and links to relevant official experiments. Support manually recording result without photo/model, optional compressed photo retention, deletion and export preference with size disclosure. Design an elegant structured notebook entry showing observation, context, model suggestion (if any), learner correction, model version and chosen lab. Link actual local storage adapters; preserve legacy backups and teacher files. No unlicensed or remote images, no automatic inclusion of photos in teacher reports.
```

### FS-A05 — Optional model installation/settings interface
```
Create a compact optional Field Scan model settings panel. It shows actual pack download size/version, Not installed / Installing with progress / Offline ready (only verified) / Interrupted / Unavailable / Remove states, explicit opt-in, cancel/retry and manual-guide alternative. Handle no internet, unsupported device, corrupted or evicted cache; no background download on startup, no false online status. Connect to actual provider install/status/remove adapter; if unavailable in Arena, use an honest disabled integration state or clearly marked prototype. Core must remain fully functional when pack is removed; no new large dependencies or CDN. Match existing design, responsive and keyboard accessible. Explain the model is learning assistance, not professional inspection.
```

### FS-A06 — Ama as an adaptive companion across experiments
```
Design and integrate Ama's offline contextual field companion into the existing V2 student/lab/Field Scan interface. Small portrait/presence and deliberate Help button; no always-open chat, no generic LLM text box. Show short 1–3 line approved hints triggered by actual experiment events, a progressive "another hint" ladder (observation, concept, explanation), why/next-step, dismiss/mute and optional read-aloud where device supports it. Use simple procedural or approved lightweight illustration, no heavy animation, honor reduced motion. Real dialogue comes from typed source-backed rule engine supplied by Codex, not arbitrary AI-generated scientific claims. Implement the UI contract with no fabricated live intelligence, maintain focus/reading order, and keep learner in control. Include one example for Fruit Juice lead/polarity and one for Field Scan context, clearly marked if using fixtures. Preserve all working interfaces and offline status.
```

### FS-A07 — Teacher misconception insights, accessibility and local-only review
```
Extend the current teacher dashboard with a practical offline concept-insights panel based on imported real quiz outcomes and Ama misconception tags. Show common concept gaps, counts with denominators, recommended source-backed discussion/lesson links and a table alternative to charts. No fabricated learner profiles, AI scoring, real-time sync or photographs by default; clear empty/missing/duplicate state. Include accessibility, mobile and print layouts. Then walk through landing → manual Field Scan → context → save notebook → lab → Ama hint → teacher results with existing local files and 2D mode. List unavailable integrations and bugs instead of claiming preview completion, and hand over actual source plus module contracts for Codex.
```

## 8. Handoff checklist

- Dataset decision: approved sources, rights, reviewer, actual counts, no leakage and external blind evaluation.
- Model decision: training executed (or not), artifact, runtime, report and thresholds, proven size and device/runtime tests.
- UI decision: chosen Arena implementation, actual code exported, manually functional fallback, no fake AI.
- Persistence: migration, local backups, opt-in photo inclusion/deletion, teacher exchange, no runtime transmission.
- Release: core gates first, model optional, all real tested results and limitations documented; no public raw data or unverified claims.

