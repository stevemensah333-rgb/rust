# Rust Coast product specification

**Status: submission version, 31 December 2026.** This document records the product scope and decisions for the current app. The public-facing overview and limitations are in README.md; judges should use the documents in docs/submission/.

Rust Coast is an offline-first corrosion science game for secondary-school learners. The six official investigations are playable games within one coastal expedition. Learners make predictions, interact with each experiment, record evidence and explain what happened. The town, tasks and notebook use the same saved learner evidence.

## Main areas

- Landing and expedition hub: introduce the setting, show the next objective and connect the six investigation locations.
- Six games: each follows its own official procedure and evidence-based completion rule.
- Notebook: collects predictions, observations, explanations, reflections and field notes.
- Field Scan: supports manual real-world observations and an optional restricted rust-checker preview.
- Ama: gives fixed, reviewed hints when asked; it is not a generative chatbot.
- Teacher workspace: supports classes, assignments, class packs, results files, lesson plans and answer keys.
- Progression: route, ranks, achievements and visible town changes are derived from evidence. They do not change the official six-lab completion rules.

## Current Field Scan status

The optional rust checker is an educational prototype and restricted preview. It is not validated corrosion recognition, inspection or safety software. It is off by default, downloaded only on request and must not be described as a production diagnostic model. See docs/fieldscan-release.md.

## Submission priorities

The final submission should be judged from the working app and the concise documents in docs/submission/. Known limitations must be stated honestly. Do not claim educator approval, classroom validation, physical-device testing or screen-reader testing unless evidence is recorded.

## Change control

The project is feature-frozen for submission. Changes should be limited to verified defects affecting scientific correctness, accessibility, privacy, offline use, data integrity or the required build. Changes to experiment rules, saved file formats or scientific claims require owner approval.
