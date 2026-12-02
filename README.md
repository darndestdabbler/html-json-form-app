# html-json-form-app

`html-json-form-app` is a static, single-file HTML form renderer that opens `.form.json` files, captures structured data, and saves the result back as `.form.json`. It requires no backend, no accounts, and no build step. The same JSON serves as both the input the renderer receives and the output it emits, establishing `.form.json` as an archival format.

## Overview

This project provides a renderer and an associated schema for a flexible, human-readable data capture format. The renderer is a standalone HTML file that interprets a `.form.json` file's structure to display an interactive form, allowing users to input data and then save the updated JSON back to disk. This pairing enables robust, offline-first data collection and archival.

## Repository layout

- `renderer/` — Single-file HTML form renderer (`index.html`) and sample `.form.json` files
- `schemas/form-schema.json` — JSON Schema describing `.form.json` files
- `tests/` — Playwright E2E specs
- `scripts/` — Maintenance scripts (`update-dompurify.ps1` / `.sh` for refreshing the inlined sanitizer; see Contributing)
- `docs/form-author-guide.md` — Author-facing guidance (attachment naming convention, pointers to external services)
- `docs/planning/` — Durable principles, lessons learned, the strategic proposal driving the current direction, and the PDF/A archival upgrade design stub
- `docs/sessions/` — The session plan and the records the dabbler framework keeps for each session
- `docs/transcripts/` — Session transcripts
- `dabbler.yaml` — The test suites and the paths each one covers

## Accessibility commitment

This project is committed to WCAG 2.1 Level AA accessibility. This commitment is actively enforced through automated tests, not merely aspirational. The `tests/a11y.spec.js` suite leverages `@axe-core/playwright` to automatically check for common accessibility violations across all sample forms, asserting zero critical or serious issues. This aligns with the durable principle documented in `docs/planning/project-guidance.md` (UI Philosophy / Accessibility baseline). Supplementary checks in `tests/utils/focus-contrast.js` ensure robust focus-ring visibility and contrast, catching issues not covered by axe-core. Additionally, print-mode accessibility is verified to ensure content readability and contrast when rendered for print.

## Archival and PDF/A

True PDF/A archival is not implemented today. The renderer ships with browser print-to-PDF functionality and adds a deterministic SHA-256 footer checksum. The optional "Export for archive" two-step flow also writes an `archivedAt` timestamp into the saved JSON. For the planned path to a full PDF/A-2b companion CLI, including its design stub (Python + WeasyPrint candidate), refer to [`docs/planning/pdf-archival-upgrade.md`](docs/planning/pdf-archival-upgrade.md). This future CLI would reuse the same `deterministicStringify` checksum to ensure footer consistency, but its development is intentionally deferred until a real consumer surfaces a regulated-archival requirement.

## Quick start

The renderer is hosted at <https://formapp.darndestdabbler.org/>. Open it and load a `.form.json` file, or open a sample directly:

<https://formapp.darndestdabbler.org/?sample=samples/simple-contact.form.json>

Tip for developers: add `?sample=samples/<file>.form.json` to the page's address to load any of the bundled samples in `renderer/samples/` automatically.

## For AI agents

Form App is meant to be used by an AI to collect structured feedback from people. The AI writes a `.form.json` file and gives each person their own copy. Each person opens <https://formapp.darndestdabbler.org/>, clicks **Choose a Form File**, and fills the form in — in one sitting, or by saving and reopening it to finish later. They save it to their own computer and tell the AI they are done. Nothing is stored on a server.

### When a person passes the form along

Form App cannot know how a given form travels. When a person passes the form along — a developer who shares the file by OneDrive or email, for example — that person gives the people filling it in explicit instructions:

1. Download the `.json` file.
2. Open <https://formapp.darndestdabbler.org/>, click **Choose a Form File**, and pick the file.
3. Fill it in.
4. Click **Save & Mark Submitted**.
5. Send the saved file back (by email, for example).

An AI that writes a form for someone to pass along drafts those instructions with it.

### Telling a finished copy

A finished copy has a top-level `status` of `"submitted"`. **Save & Mark Submitted** sets it, and only once every required field is filled in, no field fails its validation, and the person has confirmed every value the AI pre-filled with `requiresHumanReview`. Plain **Save** leaves `"in-progress"`. A copy nobody has edited yet stays `"blank"`.

### Writing a form

The schema is [`schemas/form-schema.json`](https://github.com/darndestdabbler/html-json-form-app/blob/master/schemas/form-schema.json); it is the field reference. These samples are working examples:

- [`simple-contact.form.json`](renderer/samples/simple-contact.form.json) — a short form with required fields and validation
- [`employee-onboarding.form.json`](renderer/samples/employee-onboarding.form.json) — a longer, multi-section form
- [`expense-report.form.json`](renderer/samples/expense-report.form.json) — an expense report
- [`richtext-and-repeating.form.json`](renderer/samples/richtext-and-repeating.form.json) — rich text and a repeating section with row bounds
- [`ai-question-html.form.json`](renderer/samples/ai-question-html.form.json) — question text written as sanitized HTML
- [`access-coded-sample.form.json`](renderer/samples/access-coded-sample.form.json) — a section behind an access code
- [`branded-contact.form.json`](renderer/samples/branded-contact.form.json), [`branded-footer-favicon.form.json`](renderer/samples/branded-footer-favicon.form.json), [`branded-text-footer.form.json`](renderer/samples/branded-text-footer.form.json) — branding, footers and favicon
- [`broken-prefill.form.json`](renderer/samples/broken-prefill.form.json) — pre-filled values that fail validation, shown in the pre-fill issues panel
- [`contrast-failing.form.json`](renderer/samples/contrast-failing.form.json) — a brand palette that fails the contrast checks
- [`xss-regression.form.json`](renderer/samples/xss-regression.form.json) — malicious payloads the sanitizer strips; a test fixture, not a model to copy

### Reading the answers

The saved file is the same JSON the AI wrote, with the answers filled in:

- Each field's answer is its `value`, at `sections[].fields[].value`.
- A repeating section's answers are its `rows`: one object per row, keyed by `fieldId`.
- `status` is `"blank"`, `"in-progress"` or `"submitted"`.
- `submittedBy` is what the person typed in **Submitted By**, and `submittedDate` is when the file was last saved (with either button), as an ISO 8601 timestamp.

### Example prompt

> I need feedback from three people on the new onboarding checklist. Write a `.form.json` for Form App (<https://github.com/darndestdabbler/html-json-form-app#for-ai-agents>) that asks each of them to rate every checklist step and say what is missing. I will email the file to them, so also draft the instructions I should send with it. When they send their saved files back, read each one and summarize the answers.

## Contributing

To work on the renderer locally, install the dependencies, then serve it and run the E2E tests:
```bash
npm ci
npm run serve   # http://localhost:8080/index.html
npm test
```

Every push and pull request to `master` runs the tests in GitHub Actions (`.github/workflows/ci.yml`); a push to `master` that passes them deploys `renderer/` to GitHub Pages.

Work is planned and executed in numbered sessions under `docs/sessions/`, driven by the dabbler framework; the orchestrator instruction files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) say how. The inlined DOMPurify (currently version 3.4.5, SHA-256 `10d5177ae761d2095c7f5225e46803471a46e52a51b238299722791490911eb4`) is refreshed quarterly or on any DOMPurify security advisory by running `scripts/update-dompurify.ps1` (Windows) or `scripts/update-dompurify.sh` (POSIX), which downloads a pinned release, verifies its SHA-256, and re-inlines it between `<!-- BEGIN DOMPurify -->` / `<!-- END DOMPurify -->` sentinels in `renderer/index.html`. The maintenance scripts are the authority for the pinned DOMPurify version and SHA-256; if the README and scripts ever drift, the scripts govern.

## License

MIT License
