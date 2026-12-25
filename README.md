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

The renderer is held to WCAG 2.1 Level AA, the durable principle in `docs/planning/project-guidance.md` (UI Philosophy / Accessibility baseline). What the automated suite proves, on every sample in `renderer/samples/` and in each of Chromium, Firefox and WebKit:

- **axe-core** (`tests/a11y.spec.js`) finds no WCAG 2.1 A or AA violation of any impact, and nothing it cannot decide, on each sample and on the states a person reaches: the welcome page, the access-code gate, validation errors, the pre-fill issues panel, each tab, a repeating section after Add Row, a completed form and the narrow layout. The one sample allowed to fail, `contrast-failing.form.json`, fails only on colour contrast, which is what it exists to show.
- **What axe does not check** (`tests/wcag-checks.spec.js` and the focus checks in `tests/a11y.spec.js`): reflow at 320 and 640 px, text spacing, Tab reaching and leaving every control in document order, focus rings and input borders of at least 3:1, errors tied to their fields in a status summary, visible labels contained in accessible names, and `autocomplete` reaching its control.
- **Print** keeps text readable and contrast clear.

The suite cannot judge everything: a screen-reader pass, the page at 200% zoom, colour never being the only cue, and whether headings, labels and reading order make sense. The manual checklist in [`docs/accessibility-conformance.md`](docs/accessibility-conformance.md) covers those, criterion by criterion, with what an author is responsible for. Conformance is claimed for a release only once that checklist is signed off in the record's sign-off table; no manual pass has been signed yet.

## Archival and PDF/A

True PDF/A archival is not implemented today. Printing the page from the browser (Ctrl+P, including to PDF) uses the renderer's print stylesheet, which adds a printed footer with a deterministic SHA-256 checksum of the form's state. For the planned path to a full PDF/A-2b companion CLI, including its design stub (Python + WeasyPrint candidate), refer to [`docs/planning/pdf-archival-upgrade.md`](docs/planning/pdf-archival-upgrade.md). This future CLI would reuse the same `deterministicStringify` checksum to ensure footer consistency, but its development is intentionally deferred until a real consumer surfaces a regulated-archival requirement.

## Quick start

Supported browsers: current Chrome, Edge, Firefox and Safari ([details](renderer/README.md#browser-requirements)).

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
4. Click **Mark Feedback as Complete**.
5. Send the saved file back (by email, for example).

An AI that writes a form for someone to pass along drafts those instructions with it.

### Telling a finished copy

A finished copy has a top-level `status` of `"submitted"`. **Mark Feedback as Complete** sets it, and only once every required field is filled in, no field fails its validation, and the person has confirmed every value the AI pre-filled with `requiresHumanReview`. Plain **Save** leaves `"in-progress"`. A copy nobody has edited yet stays `"blank"`.

### Writing a form

The schema is [`schemas/form-schema.json`](https://github.com/darndestdabbler/html-json-form-app/blob/master/schemas/form-schema.json); it is the field reference. These samples are working examples:

- [`simple-contact.form.json`](renderer/samples/simple-contact.form.json) — a short form with required fields and validation
- [`employee-onboarding.form.json`](renderer/samples/employee-onboarding.form.json) — a longer, multi-section form
- [`expense-report.form.json`](renderer/samples/expense-report.form.json) — an expense report
- [`richtext-and-repeating.form.json`](renderer/samples/richtext-and-repeating.form.json) — rich text and a repeating section with row bounds
- [`ai-question-html.form.json`](renderer/samples/ai-question-html.form.json) — question text written as sanitized HTML
- [`follow-up-review.form.json`](renderer/samples/follow-up-review.form.json) — a second-round form with follow-ups and navigation counts
- [`walkthrough.form.json`](renderer/samples/walkthrough.form.json) — a workflow shown as numbered steps with screenshots and a screen recording, a question about the whole of it, and questions about single steps
- [`access-coded-sample.form.json`](renderer/samples/access-coded-sample.form.json) — a section behind an access code
- [`branded-contact.form.json`](renderer/samples/branded-contact.form.json), [`branded-footer-favicon.form.json`](renderer/samples/branded-footer-favicon.form.json), [`branded-text-footer.form.json`](renderer/samples/branded-text-footer.form.json) — branding, footers and favicon
- [`broken-prefill.form.json`](renderer/samples/broken-prefill.form.json) — pre-filled values that fail validation, shown in the pre-fill issues panel
- [`contrast-failing.form.json`](renderer/samples/contrast-failing.form.json) — a brand palette that fails the contrast checks
- [`xss-regression.form.json`](renderer/samples/xss-regression.form.json) — malicious payloads the sanitizer strips; a test fixture, not a model to copy

To ask whether a workflow is right, use a `walkthrough` field: numbered steps, each with a title, an image and a caption, followed by your questions about them. Give a question about one step an `aboutStep`, and it gets a button that shows that step. Use it for mockups before the work starts and for screenshots after it is done. For each image, write `alt` that says what the image shows, for someone who cannot see it; it is required and never empty. A form you send as a file carries its images as `data:` or `https:` addresses, because the renderer cannot read files that sit beside the form. Where movement matters, a step may have a `video`, an MP4 or WebM screen recording, in place of its image. A recording is never inside the form: host it at an `https:` address. Its `description` says step by step what happens in it, for someone who cannot see or play it, and is required. See [the field's reference](schemas/README.md#workflow-steps--walkthrough).

Leave out the top-level `assignment` block. The host that issues the form to a person writes it; if a file you are revising already has one, keep it as it is.

### Keeping a form accessible

The renderer meets WCAG 2.1 AA for what it draws; what you write is yours. See [`docs/accessibility-conformance.md`](docs/accessibility-conformance.md) for the full list.

- Set `autocomplete` on a `text`, `email` or `phone` field **only** when it asks the person filling the form in about themselves — `"name"`, `"email"`, `"tel"`, `"given-name"`, `"family-name"` and so on. Leave it off a field about anyone or anything else (a manager's email, a supplier's phone), or the browser fills in the wrong person's details.
- Write labels and section titles that say what goes in the field; do not rely on shape, colour or position in instructions.
- In `questionHtml`, `html-block` and footer HTML, give every image `alt` text (`alt=""` only if decorative), give every link text, and put an `h3` before any `h4`. The renderer warns about each at load, in the issues panel and the validation summary, without blocking the form.
- Choose brand colours that clear 4.5:1; failing pairs get a "Brand contrast" warning, also non-blocking.
- Write forms in English: the page is marked as English and a form cannot yet say its language.

### Reading the answers

The saved file is the same JSON the AI wrote, with the answers filled in:

- Each field's answer is its `value`, at `sections[].fields[].value`.
- A repeating section's answers are its `rows`: one object per row, keyed by `fieldId`.
- A follow-up sits beside the answer on the field definition, at `sections[].fields[].followUp` (or `sections[].tabs[].fields[].followUp` in a tabbed section): `note` is what you wrote, and `addressed: true` means the person handled it.
- `status` is `"blank"`, `"in-progress"` or `"submitted"`.
- `submittedBy` is what the person typed in **Submitted By**, and `submittedDate` is when the file was last saved (with either button), as an ISO 8601 timestamp.

### Working in rounds

A form can go back and forth: the person fills in all or part of it, you read the saved file, revise it and hand it back, and the person fills in more.

- To ask the person to revisit a field, set its `followUp.note` — plain text saying why — and hand the file back. It works on a blank optional field too, which is how you say a blank answer matters.
- When the file returns, `followUp.addressed` says which the person handled: `true` when they edited the answer or chose **No change needed**. Read the answer again either way.
- Remove a `followUp` once it is settled. To ask again, write a new `note` and leave `addressed` out.
- Follow-ups do not block **Mark Feedback as Complete**: the person decides when they are done, and any follow-up left open is still in the saved file for you to see.
- A long form should declare `navigation`, so the person gets a count of what is left on each entry and a **Needs attention** filter that hides the finished ones. Without it, the validation summary still says how many follow-ups are open.
- The person can also search the page for "Follow-up:" — only open follow-ups read that way; addressed ones read "Addressed:".

### Example prompt

> I need feedback from three people on the new onboarding checklist. Write a `.form.json` for Form App (<https://github.com/darndestdabbler/html-json-form-app#for-ai-agents>) that asks each of them to rate every checklist step and say what is missing. I will email the file to them, so also draft the instructions I should send with it. When they send their saved files back, read each one and summarize the answers.

## Contributing

To work on the renderer locally, install the dependencies, then serve it and run the E2E tests:
```bash
npm ci
npm run serve   # http://localhost:8080/index.html
npm test
```

`npm test` runs every spec in three engines: Chromium (for Chrome and Edge), Firefox and WebKit (Safari's engine). To run one engine while you work:
```bash
npx playwright test --project=chromium
```

A change to `schemas/form-schema.json`, or a new or changed sample in `renderer/samples/`, is checked by `npm test`: `tests/schema.spec.js` validates every sample against the schema. To run that check alone:
```bash
npx playwright test tests/schema.spec.js
```

CI runs on Linux, where fonts and WebKit differ from Windows and macOS. To run the suite as CI does, from the repository root in PowerShell (or a macOS or Linux shell), with [Podman](https://podman.io/) running (the image tag is the installed `@playwright/test` version):
```bash
podman run --rm --ipc=host -e CI=1 -v .:/repo:ro mcr.microsoft.com/playwright:v1.65.2-resolute sh -c 'apt-get update && apt-get install -y fonts-dejavu-core && mkdir /work && tar -c -C /repo --exclude=./node_modules --exclude=./.[a-z]* . | tar -x -C /work && cd /work && npm ci && npx playwright test'
```

Every push and pull request to `master` runs the tests in GitHub Actions (`.github/workflows/ci.yml`); a push to `master` that passes them deploys `renderer/` to GitHub Pages.

Work is planned and executed in numbered sessions under `docs/sessions/`, driven by the dabbler framework; the orchestrator instruction files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`) say how. The inlined DOMPurify (currently version 3.4.5, SHA-256 `10d5177ae761d2095c7f5225e46803471a46e52a51b238299722791490911eb4`) is refreshed quarterly or on any DOMPurify security advisory by running `scripts/update-dompurify.ps1` (Windows) or `scripts/update-dompurify.sh` (POSIX), which downloads a pinned release, verifies its SHA-256, and re-inlines it between `<!-- BEGIN DOMPurify -->` / `<!-- END DOMPurify -->` sentinels in `renderer/index.html`. The maintenance scripts are the authority for the pinned DOMPurify version and SHA-256; if the README and scripts ever drift, the scripts govern.

## License

MIT License
