# Project work plan — sessions

**Written by `dabbler` as a fold of `activity-log.json`.**
Hand edits are overwritten by the next append. The record is the log;
this page is one view of it.

---

## Sessions

The numbered sessions are declared from `session-plan.md`; each one's task is what its own plan step declared.

| # | Session | Releasable | Declared |
| ---: | --- | --- | --- |
| 1 | Author or import the change plan | no | 2026-12-02 |
| 2 | Break the change plan into numbered sessions | no | 2026-12-02 |
| 3 | Fit the suite and retire the old framework | no | 2026-12-02 |
| 4 | Restrict the sample loader | no | 2026-12-02 |
| 5 | Continuous integration and GitHub Pages | no | 2026-12-02 |
| 6 | Upgrade Playwright and pin the CI runner to Ubuntu 26.04 | no | 2026-12-02 |
| 7 | Say the renderer is for AI-authored forms, and point AI to how | no | 2026-12-02 |
| 8 | Fit the welcome page to a desktop window | no | 2026-12-02 |
| 9 | One place to save and finish, and a wider welcome | no | 2026-12-02 |
| 10 | Supported ways to call text out in authored HTML | no | 2026-12-02 |
| 11 | Follow-ups an AI can ask for, and a navigation that shows what is left | no | 2026-12-04 |
| 12 | Validate every sample against the schema | no | 2026-12-04 |
| 13 | Hold the renderer to WCAG 2.1 Level AA | no | 2026-12-04 |
| 14 | Support Chrome, Edge, Safari and Firefox, and test each engine | no | 2026-12-04 |
| 15 | An optional `assignment` block that says where a copy came from | no | 2026-12-23 |
| 16 | A validation core with no DOM, that a server can run | no | 2026-12-24 |
| 17 | Pass the accessibility suite on the Linux runner | no | 2026-12-24 |
| 18 | A `walkthrough` field that shows a workflow as a series of steps | no | 2026-12-25 |
| 19 | The slide show, and questions that point at a step | no | 2026-12-25 |
| 20 | A step can be a screen recording | no | 2026-12-25 |

### Session 1 — Author or import the change plan

**Releasable: no.**

Record the person's brief and write the change plan for this repository. The brief: the repository was built under an old version of dabbler-ai-orchestration (the Python ai-router, docs/ai-led-session-workflow.md, docs/session-sets/, per-session scripts and old engine bootstraps in CLAUDE.md, AGENTS.md and GEMINI.md); it is to be converted to the new dabbler framework and made ready for production as soon as possible, including hosting the form renderer on GitHub. This session writes docs/planning/brief.md with the person's words and docs/planning/solution-plan.md: one paragraph on the repository as found (a static single-file renderer in renderer/, its JSON Schema in schemas/, a Playwright + axe-core suite in tests/ run by npm test, no build step) and one section per change -- fit dabbler.yaml's suite to the Playwright specs, retire the old orchestration framework, run the suite in GitHub Actions CI, deploy renderer/ to GitHub Pages, and restrict the ?sample= loader to same-origin sample paths now that the renderer is public -- each saying what changes, where, and how it is shown to work, and naming the session that declares the Playwright suite. It changes no code, test, build file, dabbler.yaml suite or packaging.

### Session 2 — Break the change plan into numbered sessions

**Releasable: no.**

Break the five changes in docs/planning/solution-plan.md into numbered work sessions appended to docs/sessions/session-plan.md, each a `### Session <N>: <title>` heading whose steps are a top-level ordered list: step 1 registers and three to six work steps follow. Session 3 fits dabbler.yaml's node suite to the Playwright specs and retires the old dabbler-ai-orchestration framework (changes 1 and 2, joined because change 1 is a single edit and must land in the first work session); Session 4 restricts the renderer's ?sample= loader to relative same-origin paths under samples/, test first (change 5, placed before hosting so the renderer is never public with an open loader); Session 5 adds the GitHub Actions CI workflow and the GitHub Pages deploy job and puts the public URL in README.md (changes 3 and 4, which share .github/workflows/ci.yml), with the person's prerequisite -- make the repository public or confirm a paid plan, and set Pages to deploy from GitHub Actions -- stated before it. No release session is planned, as the solution plan says: nothing is published to a feed and production is the Pages deployment from master. No session restructures, retargets or reformats a project, and no step says to run tests without naming the run. This session writes the plan and nothing else: no code, project, build file, test, dabbler.yaml suite or packaging changes.

### Session 3 — Fit the suite and retire the old framework

**Releasable: no.**

Fit the node test suite in dabbler.yaml to the Playwright specs (test_roots [tests], test_glob "*.spec.js", covers narrowed to renderer/, schemas/, tests/, playwright.config.js and package.json; command and runs_whole kept), then retire the old AI-led session framework: delete ai-router/, docs/ai-led-session-workflow.md, docs/session-sets/ and the per-session scripts (keeping update-dompurify.ps1/.sh), strip the old bootstrap sections outside the managed body from CLAUDE.md, AGENTS.md and GEMINI.md and the router lines from .gitignore, and fix the remaining references in README.md, docs/planning/*.md and tests/access-code-gate.spec.js, so a search of tracked files for ai-router, ai-led-session-workflow and session-sets finds only the archived history, the plan documents and the framework's own records.

**Amended after acceptance:**

- 2026-12-02 — step 'fit-node-suite': its checks: dabbler affected selects tests only by a changed test or a test named after the changed file (test_name), never by covers; renderer/index.html has neither, so no config the plan allows makes affected name the node suite for it. covers instead marks the node run of record stale for a renderer change. The check now proves the node suite owns the Playwright specs (a changed tests/smoke.spec.js is selected for node). (claude-code (anthropic, claude-opus-5-5))

### Session 4 — Restrict the sample loader

**Releasable: no.**

Restrict the renderer's ?sample= loader (change 5 of the solution plan) before hosting, so the public renderer never fetches an arbitrary URL. Tests are added to tests/open-and-save.spec.js for an absolute cross-origin URL, a protocol-relative URL (//host/...) and a ../ path, each asserting the existing "Sample load failed" state with no request made; they are run alone and seen to fail against today's loader. The loader in renderer/index.html then accepts only a relative path under samples/ and rejects anything with a scheme, a leading / or //, a .. segment or a backslash, showing the "Sample load failed" state without fetching; the open-and-save and smoke specs are run alone to see the new tests pass and existing sample loading still work. Finally the empty-state tip (.sample-note) is reworded so it no longer speaks only of serving the folder locally, keeping the ?sample=samples/simple-contact.form.json example.

### Session 5 — Continuous integration and GitHub Pages

**Releasable: no.**

Add continuous integration and GitHub Pages hosting (changes 3 and 4 of docs/planning/solution-plan.md). A new .github/workflows/ci.yml has a test job that runs on push and pull request to master on ubuntu-latest (checkout, setup Node, npm ci, npx playwright install --with-deps chromium, npm test) and a deploy job that needs test, runs only on a push to master, and publishes renderer/ to GitHub Pages with actions/configure-pages, actions/upload-pages-artifact and actions/deploy-pages under the pages: write and id-token: write permissions and the github-pages environment. The custom domain formapp.darndestdabbler.org is set in the repository's Pages settings, so no CNAME file is written. README.md gains the public URL https://formapp.darndestdabbler.org/ with a ?sample=samples/simple-contact.form.json example in place of the end-user local quick start, and keeps the contributor's local loop (npm run serve, npm test) under Contributing. The $id in schemas/form-schema.json is unchanged.

### Session 6 — Upgrade Playwright and pin the CI runner to Ubuntu 26.04

**Releasable: no.**

Fix the CI workflow that failed on Session 5's first push: upgrade @playwright/test from 1.59.1 to 1.65.2 (which supports Ubuntu 26.04) in package.json and package-lock.json, install the matching Chromium locally and confirm the Playwright suite passes on the new version, then pin both jobs in .github/workflows/ci.yml to runs-on: ubuntu-26.04 instead of ubuntu-latest, changing nothing else in the workflow.

### Session 7 — Say the renderer is for AI-authored forms, and point AI to how

**Releasable: no.**

Say that Form App is for forms an AI writes and people fill in, and point an AI to how to write one. README.md gains a `## For AI agents` section after Quick start: what Form App is for, how each person opens, fills in and saves their own copy at https://formapp.darndestdabbler.org/, the explicit instructions a person who passes a form along gives (and that an AI drafts for them), how the AI tells a finished copy by `status` "submitted", links to the schema and to each sample in renderer/samples/, where the answers sit in the saved file (each field's `value`, repeating rows, `status`, `submittedBy`, `submittedDate`), and one example prompt; the developer `?sample=` tip moves into Quick start. In renderer/index.html the empty state is rewritten as static HTML for its two readers -- a "Welcome to Form App!" heading with the person-facing text in short paragraphs, the existing Choose a Form File button, and a smaller "For AI" note linking "How to write a form" to the README anchor -- using the page's existing styles, and the page names itself "Form App" in its <title> and its default #app-name-heading. tests/smoke.spec.js asserts the new heading, the title and the AI link's href.

**Amended after acceptance:**

- 2026-12-02 — step 'smoke-test-empty-state': its files: The smoke check exposed that the longer empty state overflows its .content-area grid row (min-height lets the auto row shrink below content); a one-line grid-auto-rows fix in index.html and an overflow assertion belong with this test. (claude-code (anthropic, claude-opus-5-5))

### Session 8 — Fit the welcome page to a desktop window

**Releasable: no.**

Fit the welcome page to a desktop window. In renderer/index.html, using the page's existing styles and no new CSS system, the empty state's content becomes one left-aligned column up to 72ch wide centred in its card (a single `minmax(0, 72ch)` grid track with `justify-content: center`, replacing the 54ch paragraph cap), which takes the full width on a narrow screen; and while no form is loaded the status pill, Submitted By and the #canvas-meta line are hidden by starting them `hidden` in the markup and un-hiding them in renderForm, so the status card is one short row ("No file loaded" and its subtitle). Together these bring Choose a Form File and the "For AI" note into view in a 1366x768 window. tests/smoke.spec.js asserts at 1366x768 that on the empty state Choose a Form File and the "How to write a form" link are in the viewport and the status pill and Submitted By are hidden, and that after a ?sample= load the status pill and Submitted By are visible.

### Session 9 — One place to save and finish, and a wider welcome

**Releasable: no.**

Make the renderer's top bar the one place to save and finish, and widen the welcome column. In renderer/index.html the welcome column grows from about 72ch to about 100ch (still centred, left-aligned, full width on a narrow screen); a top-bar button 'Mark Feedback as Complete' (#mark-complete-button) follows Save and does exactly what 'Save & Mark Submitted' does today (refuses with what is left until required fields, validation and requiresHumanReview confirmations are done, then saves with status "submitted"), disabled until a form loads and hidden when embedded; the bottom .action-row card with its two buttons is removed and its #action-meta messages move to the status card's #canvas-meta line; the Print / Save as PDF and Export for archive buttons, the export dialog and the code that writes archivedAt are removed, while the print stylesheet and printed footer stay so Ctrl+P still prints cleanly; the welcome text names Mark Feedback as Complete. The saved file's data shape does not change. README.md, renderer/README.md, schemas/README.md, schemas/form-schema.json (descriptions only; the archivedAt property stays in the schema so older saved files still validate, its description saying the renderer no longer writes it) and docs/form-author-guide.md follow suit. The Playwright specs that drove the footer buttons, print button and export flow are updated or removed, the embedded-mode tests assert the new button is hidden, and the smoke test asserts the new top bar and the absence of the removed controls.

### Session 10 — Supported ways to call text out in authored HTML

**Releasable: no.**

Give authors supported, meaning-named ways to call text out in authored HTML (questionHtml, html-block, branding.footer.html). In renderer/index.html, add mark, del and ins to SANITIZER_ALLOWED.tags (attributes unchanged, so style, event handlers, cite and datetime stay stripped) and style them explicitly inside .field-question-html, .html-block and .branding-footer using the page's existing tokens: <mark> a marker-style background with dark text, <del> struck through on a light red tint, <ins> underlined on a light green tint, each passing WCAG AA and kept visible in print via print-color-adjust; add two supported classes, important (bold, var(--danger), so branding.colors.danger still applies) and muted (var(--muted)). The ai-question-html sample shows all five, including a change written as <del> followed by <ins>. schemas/README.md lists the new tags in the allowlist baseline and replaces the 'design tokens do styling' line with the supported list, saying every other renderer class (such as required-badge) is internal; docs/form-author-guide.md gains a short 'Calling text out' section with an example of each and the screen-reader note; schemas/form-schema.json descriptions follow. tests/sanitized-html.spec.js proves the new tags and classes survive and that style, event-handler, cite and datetime attributes on them are stripped; tests/a11y.spec.js adds the sample to the axe scan and checks the three tag treatments still apply under print emulation.

### Session 11 — Follow-ups an AI can ask for, and a navigation that shows what is left

**Releasable: no.**

Let an AI ask for a follow-up on a field, and make the navigation show what is left. schemas/form-schema.json gains an optional baseField.followUp {note (required, non-empty plain text, written by the AI), addressed (optional boolean, written by the renderer)}, so every existing file still validates. renderer/index.html shows a followUp as a callout where the requiresHumanReview notice sits, its note written with textContent: "Follow-up: <note>" with a No change needed button while open, "Addressed: <note>" with a Reopen button once addressed; editing the field or clicking No change needed sets addressed true and marks the form changed; the callout is tied to its control with aria-describedby, its buttons are native and hidden in print; Save and Mark Feedback as Complete write followUp as it stands (never purged); open follow-ups never block completion and add an "N follow-ups still open." clause to the summary line; a repeating column's followUp is addressed and counted once, and one on label/html-block is ignored. One pure function, collectAttentionItems, returns which fields need attention and why (required and empty, validation error, unconfirmed requiresHumanReview, open followUp; hidden and locked fields never; a repeating column once; a repeating row-count error once per section) and is the single source for per-entry counts in the navigation (mapped through findNavigationMatch, parents summing children, accessible name "<label>, N need attention") and for an All / Needs attention (N) filter with aria-pressed, mirrored beside Jump to Section on narrow screens, which hides entries at zero (keeping the active entry and any parent with a showing child), says "Nothing needs attention." when nothing is left, updates on the validation refresh, and is view state that every load starts on All. A new renderer/samples/follow-up-review.form.json shows a second-round form; schemas/README.md, README.md, renderer/README.md and docs/form-author-guide.md document the lifecycle and working in rounds; tests/follow-up.spec.js is new and navigation, a11y and postmessage-contract specs are extended.

**Amended after acceptance:**

- 2026-12-04 — step 'tests-a11y': its files: The axe scan of the new follow-up-review sample (the first axe-scanned sample with a requiresHumanReview value) found a pre-existing serious color-contrast violation: the topbar review badge text #7c2d12 sits on a translucent background over the dark topbar (1.33:1). The fix is a CSS change in renderer/index.html so the badge has an opaque light background. (claude-code (anthropic, claude-opus-5-5))

### Session 12 — Validate every sample against the schema

**Releasable: no.**

Validate every sample form against the schema. Add Ajv as a test-only dev dependency, a small helper (tests/utils/schema-validator.js) that compiles schemas/form-schema.json once with Ajv's draft 2020-12 class in strict mode, with allErrors and formats left unchecked, and a browser-free Playwright spec (tests/schema.spec.js) that proves the schema compiles, validates each renderer/samples/*.form.json as its own test read from the directory, asserts any deliberately invalid sample fails on its intended error, and shows three hand-built bad forms (unknown field property, followUp without note, html-block with a value) are refused. The renderer stays a single file with no dependency; the spec runs under npm test, so CI needs no change. schemas/README.md and README.md say how the check works and how to run it alone.

**Amended after acceptance:**

- 2026-12-04 — step 'schema-validator': its files: Ajv strict mode refuses the schema (strictTypes and strictRequired); per the person's decision the schema is fixed so it compiles under full strict mode without changing what any file may hold. (claude-code (anthropic, claude-opus-5-5))

### Session 13 — Hold the renderer to WCAG 2.1 Level AA

**Releasable: no.**

Hold the renderer to WCAG 2.1 Level AA as far as an automated suite can prove it, and write down the rest. schemas/form-schema.json gains an optional autocomplete (a non-empty autofill token list) on the text, email and phone field types, which renderer/index.html sets on the control, and the samples that ask the person for their own name, email and phone set it. tests/a11y.spec.js makes the axe scan strict (any impact under wcag2a/wcag2aa/wcag21a/wcag21aa fails, an incomplete result fails unless the spec names its rule and target with how it was checked otherwise, samples read from renderer/samples/, contrast-failing.form.json asserted to fail on color-contrast alone with its warning shown, no rule disabled and nothing excluded) and scans the states a person reaches: the welcome page, the access-code gate before and after a wrong code, validation errors with the summary, the pre-fill issues panel, each tab, an added repeating row, a completed form and the narrow layout with Jump to Section open. A new tests/wcag-checks.spec.js with helpers in tests/utils/wcag-checks.js runs, on every sample, reflow at 320 and 640 px, the text-spacing values, a keyboard walk that reaches and leaves every visible enabled control in document order (rich-text included), error identification (aria-invalid, a non-empty description, a status summary), label in name and input purpose; the focus-contrast check in tests/a11y.spec.js runs on every kind of control the samples render and also measures each input's boundary at 3:1. Every failure these find is fixed in renderer/index.html with the existing tokens, in the step whose test finds it, each fix named in that step's notes with its criterion; one that would change what a form may hold is reported blocked. The renderer warns at load, as it does for contrast, about what an author can break and the sanitizer does not already rule out. docs/accessibility-conformance.md records all 50 Level A and AA criteria with how each is met and the test or manual check that shows it, the author's responsibilities, and a manual checklist ending in an empty sign-off table; README.md, schemas/README.md, renderer/README.md and docs/form-author-guide.md say exactly what is proved and document autocomplete. The suite stays Playwright with @axe-core/playwright on Chromium, and the renderer stays one file with no dependency.

**Amended after acceptance:**

- 2026-12-04 — step 'errors-label-purpose': its files: The 2.5.3 check found the pre-fill badge's aria-label does not contain its visible text and questionHtml controls are named by the hidden fieldLabel instead of the visible question; batch-validation.spec.js and sanitized-html.spec.js assert those old names and must follow the fix. (claude-code (anthropic, claude-opus-5-5))

### Session 14 — Support Chrome, Edge, Safari and Firefox, and test each engine

**Releasable: no.**

Support Chrome, Edge, Safari and Firefox, and prove it by running the whole Playwright suite, the accessibility suite of Session 13 included, in all three engines. playwright.config.js gains the projects firefox (devices['Desktop Firefox']) and webkit (devices['Desktop Safari']) beside chromium, which speaks for Chrome and Edge, and both builds are installed locally with npx playwright install firefox webkit; the version of @playwright/test does not change. The suite is run in Firefox and then in WebKit and every failure is fixed: a renderer misbehaving in that engine is fixed in renderer/index.html with its existing styles and tokens and no browser sniffing, and a failure from how a test drives the browser (Tab focus, date typing, download capture) is fixed in the test or its helper without weakening what it asserts in Chromium; no test is skipped by engine, and where a browser really behaves differently the test asserts what it does and the difference is written down. The CI install step becomes npx playwright install --with-deps chromium firefox webkit and nothing else in the workflow changes. docs/planning/lessons-learned.md gains an entry for each engine difference a later session would trip on. renderer/README.md names current Chrome, Edge, Firefox and Safari as supported, with Open using a file picker and Save downloading a file in Firefox and Safari for want of the File System Access API; README.md lists the four in one line linking there and says under Contributing that npm test runs three engines and npx playwright test --project=chromium runs one; docs/accessibility-conformance.md says the automated rows are proved in all three engines, that Playwright's WebKit is Safari's engine and not Safari, and gains a manual pass in real Safari with VoiceOver with its own sign-off row. The renderer stays one file with no dependency.

**Amended after acceptance:**

- 2026-12-04 — step 'firefox-pass': its files: The only Firefox failure is a race in the Add Row test of tests/a11y.spec.js (rows counted before the form rendered); the fix is in that spec, and no renderer or helper change was needed. (claude-code (anthropic, claude-opus-5-5))
- 2026-12-04 — step 'webkit-pass': its files: WebKit's only failures were the keyboard walk on the two samples with links (WebKit keeps links off Tab); the fix is in the walk helper and its spec, and no renderer or focus-contrast change was needed. (claude-code (anthropic, claude-opus-5-5))

### Session 15 — An optional `assignment` block that says where a copy came from

**Releasable: no.**

Add an optional top-level `assignment` object to schemas/form-schema.json, so a host can stamp a form copy with what it was issued for: projectId, assignmentId, formId and formVersion (integers of at least 1) and issuedTo (a non-empty string), all five required when the block is present and no other property allowed. It is information, never authorization. Schema tests show a full block validates and that a missing issuedTo or an unknown property is refused; browser tests show the renderer keeps the block unchanged through Save, completion, renderer.draftSaved, renderer.submitted and a draft restore, where the host's block wins. The renderer is expected to need no change, and the postMessage protocol stays at version 1. schemas/README.md and README.md document the block.

### Session 16 — A validation core with no DOM, that a server can run

**Releasable: no.**

Move the renderer's validation rules into a DOM-free core that a server can run: a script element of its own in renderer/index.html, between the lines `// BEGIN validation core` and `// END validation core`, defining one global, validationCore, whose validateForm(formData, lockedSectionIds) returns { errors, hiddenFields }. The renderer then calls the core and only displays its result, the replaced code is deleted, and row-limit errors block submission. tests/validation-core.spec.js runs the extracted core in a bare Node vm context and compares it with what the page shows for the samples; the postMessage spec covers a submit request on a form below minRows. The renderer and schema READMEs and the project guidance document the core and its contract.

### Session 17 — Pass the accessibility suite on the Linux runner

**Releasable: no.**

Make the accessibility suite pass on Linux, where CI runs it. Reproduce the CI failures in the Playwright Linux container with Podman; let the top bar file name wrap instead of clipping; have the keyboard walk ask the browser whether links are on Tab; keep code in authored HTML as large as the text around it in print; give date and time controls their focus ring in Linux WebKit; run the whole suite in the container on the changed tree; and record the lesson and the container command in lessons-learned.md and README.md. No test is skipped, no assertion is weakened, the page tests for no browser by name, and @playwright/test keeps its version.

### Session 18 — A `walkthrough` field that shows a workflow as a series of steps

**Releasable: no.**

Add a display-only `walkthrough` field type that shows a workflow as an ordered series of steps, each with a number, a title, an image and an optional caption. The schema gains the type; the renderer builds every element itself from plain text, loads only https:, data: PNG/JPEG/GIF/WebP and relative image addresses, shows the alt text and a message where an image is refused or fails, hides and shows the field by visibleWhen, prints every step, and keeps the field unchanged in what is saved and submitted. A sample with screenshots of the renderer's own samples, tests in all three engines, and the documents go with it. The sanitizer's list, the postMessage protocol version and what the validation core returns for existing forms do not change. The slide show and video are Sessions 19 and 20.

### Session 19 — The slide show, and questions that point at a step

**Releasable: no.**

Show the steps of a walkthrough in a slide show over the page, built on a <dialog> element with no library: opened from a step's image or from a View as slide show button, moved with buttons and keys, with a Play that never starts by itself and a Full screen button shown only where the browser allows it. Any field that takes an answer may carry aboutStep, naming a walkthrough's fieldId and a stepId in it, and the renderer then shows a button beside the question that opens the slide show at that step; a reference that names nothing shows no button. The validation core ignores aboutStep, and the sanitizer's list and the postMessage protocol do not change. The walkthrough sample gains a question for each of two steps, and tests in all three engines, a run of the suite in the Linux container and the documents go with it.

### Session 20 — A step can be a screen recording

**Releasable: no.**

Let a step of a walkthrough be a screen recording in place of an image. The schema gives a step exactly one of image and video; a video names its address, type, text description and poster image, and may have a sha256 and captions. The renderer shows the poster with a play mark and the description in the page, and plays the recording in the slide show in a native video element with controls, never by itself; Play stops at a video step, and leaving the step pauses the recording. An address that is not https: or relative, or a recording that fails to load, leaves the poster, the description and a message. Print has the poster, the description and the address. The walkthrough sample gains one short WebM step, and tests in all three engines, a run of the suite in the Linux container with Podman and the documents go with it. The sanitizer's list, the postMessage protocol and the validation core do not change, and nothing is released or tagged.
