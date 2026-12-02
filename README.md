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
