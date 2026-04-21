# Project Guidance

> **Purpose:** The single source of truth for durable strategic commitments
> (Principles) and specific rules and patterns (Conventions) that apply to
> this repo and future projects built from the same workflow direction.

Read this file before every AI-led session. Use it as the first-stop reference
before changing architecture, testing strategy, UI patterns, workflow assets,
or human-UAT conventions.

Session-set specs may narrow the scope for a particular effort, but they should
not silently violate anything here without explicit human approval.

The file has two top-level sections:

- **Principles** — durable strategic commitments (the *why* and *what*). Slow
  to change; every principle should explain the reasoning behind itself.
- **Conventions** — specific rules, patterns, values, and code styles (the
  *how*). Faster to change; often promoted from successful lessons or
  demoted from over-general principles.

When a principle implies a specific rule, put the principle under Principles
and the concrete rule under Conventions. At the end of every session set the
orchestrator proposes reorganization candidates — promotions from Lessons to
Conventions/Principles, demotions, relocations — and the human accepts or
rejects each (see `docs/ai-led-session-workflow.md` Step 9, post-notify).

---

## Principles

### Architecture

- The renderer is a single `index.html` file loaded directly from the
  filesystem or a static host. No build step, no bundler, no runtime
  framework dependency.
- Forms are described by a single JSON schema (`schemas/form-schema.json`).
  That schema is the contract shared by every producer and consumer of
  `.form.json` files — the renderer is only one such consumer.
- A `.form.json` file is both the input that the renderer receives and,
  after filling, the output it emits. The schema must therefore be stable
  enough to archive: yesterday's submissions must still open cleanly in
  today's renderer.
- No server, no accounts, no vendor lock-in. Persistence, if added, should
  default to local filesystem or browser storage.
- Vanilla HTML, CSS, and JavaScript are preferred. Adopt a library only
  when a concrete capability can't be met by the platform at a cost the
  single-file delivery target can absorb — and document the reason in a
  session set before adopting.
- Keep the renderer's behavior testable from the outside via Playwright.
  Do not introduce internal module graphs that Playwright cannot observe
  through the DOM.

### UI Philosophy

- Accessibility baseline: WCAG 2.1 AA for all interactive controls and
  form feedback. Keyboard operability, visible focus, and contrast are
  not optional.
- Prefer native HTML controls (`<input>`, `<select>`, `<textarea>`,
  `<button>`, `<fieldset>`, `<legend>`, etc.) before custom widgets. If a
  custom control is needed, it must carry equivalent keyboard, ARIA, and
  focus behavior.
- Use progressive enhancement: the form should render and function with
  CSS styling alone; JavaScript adds validation, conditional logic, and
  save/submit behavior but never gates basic form input.
- Favor explicit form structure in the JSON schema (named sections,
  named fields, explicit validation rules) over clever inference. The
  schema should read as a contract, not a puzzle.
- Styling and theming changes go through reusable CSS tokens (custom
  properties) rather than ad-hoc per-element overrides. If a visual
  treatment carries meaning (required, invalid, disabled, selected), it
  must be testable automatically.
- Do not build custom wrappers that merely rename native behavior.
  Custom abstractions must earn their existence by adding durable value
  (reuse, accessibility, testability, or developer experience).

### Testing Hierarchy

Testing follows this order of preference:

1. Strict unit tests (pure JS helpers, schema validators, pure
   transformations — anything that can be isolated from the DOM)
2. Integration tests (renderer + schema + sample `.form.json` together,
   without a real browser where possible)
3. True end-to-end tests (Playwright against a real browser + real DOM)
4. Human UAT through the checklist editor

**Strict unit tests first.** Use them for any logic that can be isolated
from the DOM and from I/O. Structure JavaScript so the unit-testable
portions are factored into functions or modules that can be exercised
without DOM setup.

**Integration tests second.** Where pure unit tests are not possible,
prefer lighter harnesses that still avoid a real browser: a JSDOM-based
test that loads the renderer against a sample `.form.json` can validate
rendering, validation, and state transitions without paying the
Playwright startup cost.

**True E2E for real browser and real DOM proof.** Use Playwright when
the lower layers cannot adequately prove the behavior, and to build
confidence in meaningful user workflows. True E2E means more than
"page loads" — input validation behavior, tab order, keyboard
navigation, conditional-section visibility, save-and-reload round
trips, and the effect of important workflows on the persisted
`.form.json` are all fair game.

**Styling and accessibility must be tested too.** Styling defects that
materially affect usability should be caught before human UAT whenever
practical. Reusable components and key workflow screens should have
automated checks for visible focus, contrast, readable text against
backgrounds, layout overlap, and other WCAG 2.1 AA-adjacent
presentation risks.

**Human UAT last.** Human UAT is a confidence and judgment layer, not a
replacement for the automated hierarchy. Use it for clarity, coherence,
trust, visual quality, and other judgments automation cannot score
well. If human UAT starts finding numerous broken controls, the
automation strategy needs correction before more human testing
continues.

### Human UAT Philosophy

> Human UAT reviews judgment, not correctness. Every functional claim in
> a UAT checklist must have E2E test coverage that exercises the same
> sequence and verifies the same outcome. Items that genuinely cannot
> be automated must be flagged as judgment items with justification.

This principle is the answer to the governance question *"what stops an
AI agent from shipping broken code?"* The answer is **not** *"the human
will catch it in UAT."* Human UAT is the judgment backstop; automated
E2E tests are the correctness backstop. Handing a human a checklist
full of untested steps inverts the testing hierarchy and makes the
human the first automation pass — slow, frustrating, and corrosive to
the feedback loop. See the `E2E Coverage Before UAT` section and rule
11 of the authoritative rules list in `docs/ai-led-session-workflow.md`
for the procedural enforcement.

- **Step N in the UAT checklist corresponds to Step N in the E2E test.
  Identical actions. Identical parameters. Identical verifications.
  Not "equivalent" — identical.** The discipline is mechanical on
  purpose: if "equivalent" were enough, every drift point between
  prose and automation would re-surface as a human surprise. A
  Playwright test that clicks a field with a different label, or
  drives a different sample file, or asserts against a paraphrased
  expectation, does not satisfy this discipline even when it passes.
- **Parameter values are shared, not parallel.** Sample filename,
  field values, keyboard sequences, and expected outcomes that the
  human will act on are the same literal values the Playwright test
  drove. The structured `Steps` `TestData` object is the shared source
  of truth; the Playwright fixture reads from the same values.
- **E2E passes before the human is notified.** Sequencing matters: the
  Playwright suite runs to green first, the checklist is generated
  from the green suite, `uat-coverage-review` returns VERIFIED on the
  pair, then the commit lands, then the human is notified. Generating
  a checklist against a red suite and asking the human to triage is
  the failure mode this principle exists to prevent.
- **Judgment items still get sequence coverage.** An item flagged
  `IsJudgmentItem: true` is exempt from the matching-step requirement
  but not from the reachability requirement — a test must still drive
  the UI to the state the human will be evaluating, so the human is
  rendering judgment on a verified-live screen rather than debugging
  an exception. A one-sentence justification accompanies every
  judgment flag.
- Human UAT is where confidence and judgment live. It is not where
  basic operability defects should first be discovered.
- Pending human UAT blocks downstream sessions unless the human
  explicitly overrides the pause.
- Capture screenshot evidence when practical so the human can see
  styling and interaction changes evolve across sessions.

### Precedence

When guidance appears in multiple places, apply it in this order:

1. Explicit human direction in the current conversation
2. Session-specific spec requirements
3. This document
4. Supporting planning notes and roadmaps

If those sources conflict in a meaningful way, stop and confirm with the
human before proceeding.

---

## Conventions

### HTML Structure

- Use semantic elements: `<form>`, `<fieldset>`, `<legend>`, `<label>`,
  `<input>`, `<select>`, `<textarea>`, `<button>`. Avoid `<div>`-only
  structures when a semantic element fits.
- Every form control has an associated `<label>` (either wrapping or
  `for=`). Placeholder text is not a substitute for a label.
- Grouped radios and checkboxes live inside a `<fieldset>` with a
  `<legend>`.
- Required fields are marked with both `required` (HTML attribute) and
  `aria-required="true"` where ambiguity exists, plus a visible marker
  defined by a reusable CSS token.

### CSS

- Use custom properties (CSS variables) for colors, spacing, typography,
  and state indicators. Centralize tokens near the top of the stylesheet
  so theming is a single-edit change.
- Prefer logical properties (`margin-inline`, `padding-block`) where
  relevant so direction and layout changes remain trivial.
- Do not use `!important` unless isolating a critical accessibility
  override. Document the reason inline when you do.
- Focus states are visible on every interactive element. `:focus-visible`
  is preferred over `:focus` when the element also responds to pointer
  events.
- Contrast, focus ring, and state colors are chosen from the token set
  and verified against WCAG 2.1 AA.

### JavaScript

- Prefer small, pure functions that take `.form.json`-shaped data and
  return data. Side effects (DOM writes, storage, network) happen at
  clearly named boundaries.
- Use ES modules or plain script tags consistent with the single-file
  delivery target. Do not introduce a bundler.
- Event handlers use `addEventListener`. Inline handlers (`onclick="…"`)
  are only acceptable inside generated HTML that has no other path.
- Avoid mutating incoming data. Treat `.form.json` input as immutable
  and emit a new object on save.
- Keep logic that could be unit-tested separate from logic that touches
  the DOM.

### JSON Schema Shape

- Field names follow `camelCase`. Section and enum names follow
  `PascalCase`. Consistency with `schemas/form-schema.json` is the
  authority; update that schema first, then conform call sites.
- Human-readable labels, help text, and validation messages live in
  the schema alongside the field definition, not in the renderer.
  The renderer should never contain form-specific strings.
- Prefer explicit `type` values (`"string"`, `"integer"`, `"boolean"`)
  over loose polymorphism. Where a field can carry multiple types,
  document why in the schema's `README.md`.

### Styling And Spacing

- Standardize spacing and layout rhythm through CSS custom properties
  rather than ad hoc per-page margin and padding choices.
- Theme and styling changes should go through reusable, testable
  guardrails when practical so foreground/background combinations,
  selected states, and dynamic color changes remain readable and
  accessible.
- If a visual treatment is important enough to carry user meaning, it is
  important enough to validate automatically.
- Use a combination of unit tests, DOM-level assertions, accessibility
  tooling, and screenshot or visual-regression evidence for high-value
  screens.

### Testing Conventions

- Factor pure-logic portions out of mixed-responsibility functions so
  they can be strict-unit-tested. Do not keep mixed-responsibility
  functions intact when the pure-logic portion can be split out.
- Integration tests should not become a substitute for unit tests when
  logic could have been isolated earlier.
- Lightweight DOM-level tests (JSDOM or equivalent) should carry as much
  UI verification load as is realistically possible before resorting to
  full Playwright runs.
- Do not treat markup-presence tests as sufficient proof for interactive
  controls. If a button, toggle, conditional section, or similar control
  exists for user interaction, automated tests should exercise the
  interaction itself.
- E2E tests must use the same user entry points a human uses when the
  goal is to validate navigation or operability. Do not bypass the
  control under test with direct state manipulation and then treat that
  as proof the control works.
- For supported user workflows, automation should prove not only
  persistence outcomes (the emitted `.form.json`) but also visible UI
  outcomes: validation messages when expected, active state changes,
  conditional sections appearing and disappearing, save feedback, and
  keyboard-operable control flow.
- Playwright runs against the repo's `renderer/` served as static
  files. No Docker layer is required; the default machine-wide
  browser cache at `%LOCALAPPDATA%\ms-playwright` is reused.
- When practical during UI and E2E work, provide screenshots to the
  human so they can see visual state and interaction progress.

### Human UAT And Checklist Editor

- Use the UAT checklist editor schema from
  `https://github.com/darndestdabbler/uat-checklist-editor/blob/main/checklist-schema.json`
  for checklist JSON files intended for human execution.
- Open and run those files through
  `https://darndestdabbler.github.io/uat-checklist-editor/`.
- Save human review results inline in the checklist JSON itself. Do not
  create a separate empty `*-findings.json` scaffold for pending review.
- **Generate a new UAT checklist per session set.** Name the file
  `{session-set-slug}-uat-checklist.json` and place it inside that
  session set's folder. Do not re-use or re-run a checklist from an
  earlier session set — each set should have its own inline result
  record so audit history stays scoped and unambiguous.
- Include concrete test data (sample filename, field values, expected
  saved values) in the `HumanAction` field for any step that involves
  loading, filling, or saving a form. The reviewer should not have to
  guess which sample to load or what to type.
- When a session creates or refreshes a human-UAT checklist and that
  review has not yet been completed, treat the pending human step as a
  blocker for new sessions unless the human explicitly overrides it.
- Handoff messages for pending UAT must be unmistakable: name the
  checklist path, link the editor, say that the agent is waiting for
  the human response, and keep any optional parallel work low-risk.
- **Playwright pre-testing per UAT item is mandatory.** Before
  committing a checklist to the repo and notifying the human, each
  functional `Review` item must have a corresponding Playwright test
  that:
  1. Opens the renderer with the same `.form.json` sample the checklist
     names.
  2. Executes the same navigation and interaction steps the checklist
     describes, using the same parameter values — the ones carried in
     the item's `TestData` object or, for legacy items, embedded in
     the `HumanAction` text.
  3. Asserts the objective portion of the expectation: the expected
     DOM state was reached, the required controls are present and
     operable, the described save/round-trip behavior occurred, no
     uncaught console error bubbled up, and no required data is
     missing from the UI or the emitted `.form.json`.

  **Preferred authoring shape for items paralleling an E2E test:** use
  the extended checklist schema's structured `Steps` array with
  numbered steps, each step's `Verifications` list, and
  `E2ETestReference` set to the fully-qualified test name. The step
  numbers, actions, parameters, and verifications in the checklist are
  *identical* to those in the matching Playwright test — see
  `Principles → Human UAT Philosophy` for the rationale. Legacy
  `HumanAction`/`Expectation` items remain valid and render in the
  editor unchanged; prefer the structured form whenever parallelism
  with an E2E test exists.

  **Authoring and verification go through the router.** Use
  `route(task_type="uat-plan-generation")` to produce the structured
  checklist from the session set's spec and the Playwright coverage
  file. Before committing, call
  `route(task_type="uat-coverage-review")` with the generated checklist
  and the Playwright file — it returns VERIFIED only when every
  non-judgment item has a matching E2E step with identical action,
  parameters, and verifications. A mismatch blocks the checklist
  handoff.

  Group the Playwright tests in a `*-uat-coverage.spec.ts` file under
  `tests/` and cross-reference the UAT item in a comment on each test
  so future changes stay in sync. If a test is infeasible because the
  expectation is purely aesthetic, mark the checklist item
  `IsJudgmentItem: true` with a one-sentence justification — the test
  still covers the step sequence and asserts reachable-state so the
  human is rendering judgment on a verified-live UI. Checklists shipped
  without this coverage are a session-closeout defect — re-run the
  pre-test step before marking the session complete.

---

### Code Style

- HTML uses two-space indentation. Attributes stay on one line until they
  exceed ~100 characters, then wrap one per line indented under the tag.
- CSS uses two-space indentation. One declaration per line. Property
  names in `kebab-case`. Custom-property names use the same casing:
  `--color-text-primary`, `--spacing-inline-sm`.
- JavaScript uses two-space indentation, single quotes for strings,
  trailing commas where ES2017+ allows, and semicolons. Functions and
  variables use `camelCase`; constructors and classes use `PascalCase`;
  module-scoped constants that stand in for true constants use
  `SCREAMING_SNAKE_CASE`.
- JSON (schema and `.form.json`) uses two-space indentation, double
  quotes, and no trailing commas. Field keys follow the schema's
  casing rules (`camelCase` for instance fields, `PascalCase` for
  section and enum names).
- Prefer named functions over anonymous function expressions inside
  event handlers so stack traces and Playwright trace viewers stay
  readable.

### Workflow Expectations

- Before every session, read this file and `docs/planning/lessons-learned.md`.
- Keep `README.md`, schema `README.md`, and inline JSDoc/HTML comments
  current enough to describe the validated system rather than
  historical assumptions.
- Save verifier output raw and never edit session-review files after
  they are written.
- Log every AI-led session step in the active session set.
- Keep accessibility, browser coverage, and workflow-asset changes
  aligned with the UI Philosophy and Testing Hierarchy principles in
  this document.
- AI instruction documents (CLAUDE.md, AGENTS.md, GEMINI.md) reference
  this file and `docs/ai-led-session-workflow.md` so future agent runs
  inherit the same durable expectations.
- When the human gives a session instruction or decision that appears
  durable enough to guide future sessions or future projects, ask
  whether it should be incorporated into this document.
- When a failure reveals a reusable strategy, recommend a corresponding
  update to `docs/planning/lessons-learned.md`.
- Before calling `route(task_type="session-verification")`, include
  related files the verifier might reasonably look for, or disclose
  them in an out-of-scope section of the prompt. Missing context
  produces false positives about "missing" code that actually lives in
  a sibling file; the verifier only sees what the prompt includes.
- Before physically deleting a file, function, or schema field whose
  consumers are referenced by a later session or session set, count
  the consumer files. If a scheduled future session already owns the
  consumer rewrite, mark the item deprecated (with a comment or schema
  annotation) instead of deleting it. This keeps the repo green and
  lets the deletion land naturally in the session that rewrites the
  last consumer. Disclose the deviation in the end-of-session
  verification prompt.
