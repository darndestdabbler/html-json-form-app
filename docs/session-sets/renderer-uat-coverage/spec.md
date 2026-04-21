# Renderer UAT Coverage Spec

> **Purpose:** Build the Playwright E2E coverage that Rule 11 requires for
> the renderer UAT handoff, authored per functional area, then run 2–3
> human-UAT + remediation cycles against the covered suite.
> **Created:** 2026-04-21
> **Session Set:** `docs/session-sets/renderer-uat-coverage/`
> **Prerequisite:** `renderer-uat` session set closed (change-log present).
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.

---

## Project Overview

The predecessor session set `renderer-uat` shipped schema, renderer, and
sample-form changes driven by the first human UAT pass, and refreshed a
checklist for a second pass. That checklist was **not** handed off to the
human because Rule 11 (`E2E Coverage Before UAT`) requires every
functional checklist item to have matching Playwright coverage before the
human is notified, and at session-4 close the only coverage was a
two-test smoke spec.

This session set closes that gap. It authors the Playwright suite one
functional area at a time, produces a fresh `renderer-uat-coverage-uat-
checklist.json` using the structured `Steps` / `Verifications` /
`E2ETestReference` schema (so each checklist step maps 1:1 to a test
step), and then runs the human UAT cycles against a checklist whose
every non-judgment item already passed in CI.

### Why per-functional-area sessions

Coverage sessions run Playwright suites, and those suites take time to
execute. Breaking coverage into one-functional-area-per-session keeps
each session's test run bounded, keeps the verifier prompt focused on a
narrow slice of the renderer, and lets the human review incremental
progress between sessions. The trade is a larger session count, which
this spec accepts intentionally.

### What replaces the legacy checklist

`renderer-uat/renderer-uat-checklist.json` is the legacy prose-form
checklist refreshed at the end of `renderer-uat`. It is retained as a
historical artifact but will **not** be executed — it has no matching
E2E coverage, and per the per-session-set convention each session set
ships its own checklist. This set's checklist
(`renderer-uat-coverage-uat-checklist.json`) is authored fresh in
structured form.

---

## Feature 1: Playwright E2E Coverage

### Scope

- A Playwright spec per functional area under
  `tests/<functional-area-slug>.spec.js`, each containing one test
  per checklist item in that area.
- Test IDs follow the pattern `<area>:<item-slug>` (e.g.
  `open-and-save:startup-experience`) so `uat-coverage-review` can
  match checklist items to tests mechanically.
- Each test drives the renderer through the same user entry points a
  human would use (Open button, Save button, keyboard, actual form
  controls) — no `page.goto()` shortcuts past a tested control, per
  the "Do Not Treat Direct Route Navigation As Proof" convention.
- Each test asserts the **objective** portion of its paired checklist
  item's expectation. Judgment-only items (aesthetic, "feels right")
  still get a reachability test and are flagged `IsJudgmentItem: true`
  in the checklist with a one-sentence justification.

### Standards

- JavaScript (not TypeScript), matching the existing
  [tests/smoke.spec.js](tests/smoke.spec.js) and `playwright.config.js`.
- Each spec begins with a `test.describe('<Functional Area Name>', …)`
  block. Each `test(name, …)` name **exactly** matches the checklist
  item's `ItemLabel` so `uat-coverage-review` can pair them by text.
- Test parameters (sample filenames, field values, expected saved
  values) are declared as `const` objects at the top of the spec and
  reused by both the Playwright test and the corresponding checklist
  item's `TestData` object — one source of truth per item.
- Tests assert no uncaught console errors during the exercised
  sequence. Console-error listeners go in `test.beforeEach` per spec.
- Every spec runs in CI via `npx playwright test` with no additional
  setup beyond the existing `webServer` block.

### Out of scope

- Visual-regression / screenshot comparison. Aesthetic verdict stays
  with the human via judgment items. Screenshots may still be attached
  to test failures when helpful.
- New renderer features. This set **reads** the renderer as-shipped by
  `renderer-uat`. If a test reveals a genuine renderer defect, it is
  logged as a Major/Critical issue on the verifier round and
  remediated inside the same session (not deferred), per Rule 6.

---

## Feature 2: Structured Checklist

### Scope

- One checklist JSON at
  `docs/session-sets/renderer-uat-coverage/renderer-uat-coverage-uat-checklist.json`.
- Every non-judgment item uses the structured `Steps` array with
  numbered steps, each carrying an `Action`, optional `TestData`,
  and a `Verifications` list, plus an `E2ETestReference` pointing at
  the paired Playwright test.
- Judgment items (purely aesthetic expectations) keep the legacy
  `HumanAction` / `Expectation` shape but add `IsJudgmentItem: true`
  and a `JudgmentJustification` string.
- The checklist is written incrementally across the coverage sessions.
  Each coverage session appends its functional area's items and commits
  the partial checklist. The final coverage session (Session 9) runs
  `route(task_type='uat-coverage-review')` against the full checklist
  + test suite and must return `VERIFIED` before the session closes.

### Standards

- Conforms to the editor schema at
  `https://github.com/darndestdabbler/uat-checklist-editor/blob/main/checklist-schema.json`.
- Human results are saved inline on the same file across UAT cycles —
  `Passes` and `Feedback` are updated in place, never duplicated into
  a sibling findings file.
- **Write-pattern guard** (from lessons learned): any session that
  edits the checklist uses `json.load` / `json.dumps` round-trip
  writes, never text-append. The verifier-truncation lesson applies —
  each session that modifies the checklist calls `json.load` on it
  before and after its edit as a pre-commit guard.

---

## Session Plan

### Phase 1: Coverage By Functional Area (Sessions 1–9)

Each coverage session follows the same shape:

1. Scaffold or extend `tests/<area-slug>.spec.js` with one Playwright
   test per checklist item in the area.
2. Scaffold or extend
   `docs/session-sets/renderer-uat-coverage/renderer-uat-coverage-uat-checklist.json`
   with one structured item per test, linking via
   `E2ETestReference`.
3. Run `npx playwright test tests/<area-slug>.spec.js` to green.
4. Run `dotnet build` (expected no .NET changes — recorded for parity).
5. Cross-provider `session-verification` on the new spec + checklist
   slice.
6. Commit the spec, the checklist delta, and any bug-fix edits to
   `renderer/index.html` if the test exposed a real defect.

The area order below is chosen so foundational flows (open/save,
navigation) land first, followed by the three sample forms in
increasing complexity, then the cross-cutting concerns (validation,
branding, accessibility, overall).

---

### Session 1 of ~13: Open and Save Workflow Coverage

**Functional area:** `Open and Save Workflow` (3 items: Startup
Experience, Open Flow, Save Flow).

**Steps:**
1. Create `tests/open-and-save.spec.js` with three tests matching the
   three functional items. Exercise the Open button and the Save
   button as a user would, not `page.goto('?sample=')`.
2. Assert: empty state visible before open; navigation list populated
   after open; save-toast appears and auto-dismisses; reopened file
   round-trips entered values.
3. Create `renderer-uat-coverage-uat-checklist.json` with the file
   header and this area's three structured items. Include
   `TestData.SampleFile = 'renderer/samples/simple-contact.form.json'`
   and concrete field values.
4. Run `npx playwright test tests/open-and-save.spec.js` to green.
5. Cross-provider `session-verification` on the spec + checklist
   slice + any renderer fixes. Include the full checklist (not
   truncated — file is small at this point).

**Creates:** `tests/open-and-save.spec.js`,
`docs/session-sets/renderer-uat-coverage/renderer-uat-coverage-uat-checklist.json`
**Touches:** possibly `renderer/index.html` if a defect surfaces
**Ends with:** 3 green Playwright tests, 3 structured checklist items.
**Progress keys:** `session-1/open-save-spec`,
`session-1/checklist-scaffold`, `session-1/open-save-verification`

---

### Session 2 of ~13: Navigation Coverage

**Functional area:** `Navigation` (2 items: Desktop Navigation Pane,
Responsive Navigation).

**Steps:**
1. Create `tests/navigation.spec.js` covering desktop-fixed-nav
   behavior (scroll the canvas, assert nav pane stays anchored) and
   responsive mobile-jump control.
2. Use `page.setViewportSize` to exercise both desktop and narrow
   viewports in separate tests.
3. Append two structured items to the checklist; link
   `E2ETestReference` to the new tests.
4. Run the spec to green; cross-provider verify.

**Creates:** `tests/navigation.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`, possibly
`renderer/index.html`
**Ends with:** 5 green tests (cumulative), 5 checklist items.
**Progress keys:** `session-2/navigation-spec`,
`session-2/checklist-navigation`, `session-2/navigation-verification`

---

### Session 3 of ~13: Simple Contact Form Coverage

**Functional area:** `Simple Contact Form` (2 items: Core Fields,
Header Metadata).

**Steps:**
1. Create `tests/simple-contact.spec.js`. Core-fields test enters
   name / email / phone / message and asserts the rendered DOM. The
   header-metadata test exercises the status control and the
   Submitted By field across a save.
2. Assert input mask behavior on the phone field (`(555) 123-4567`
   format on keystroke).
3. Append two items; verify.

**Creates:** `tests/simple-contact.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`
**Ends with:** 7 green tests, 7 checklist items.
**Progress keys:** `session-3/simple-contact-spec`,
`session-3/checklist-simple-contact`, `session-3/simple-contact-verification`

---

### Session 4 of ~13: Expense Report Coverage

**Functional area:** `Expense Report` (3 items: Overall Layout,
Repeating Sections, Conditional Behavior).

**Steps:**
1. Create `tests/expense-report.spec.js`. Repeating-sections test
   adds rows via the actual button, fills line items, removes a row,
   and asserts DOM row count. Conditional test toggles the approval
   status and asserts the denial-reason field's visibility.
2. The repeating-row date-range rule added in renderer-uat/session-4
   is tested here (expense-date outside trip-date range triggers
   inline error). This item is actually *Cross-Field Rules* which
   formally belongs to `Validation and Feedback` (session 6) — but
   the DOM the test drives lives in the expense-report sample. Split
   resolution: this session adds the expense-specific test that the
   Cross-Field Rules checklist item will reference; the item itself
   is authored in session 6.
3. Append three items; verify.

**Creates:** `tests/expense-report.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`
**Ends with:** 10 green tests, 10 checklist items.
**Progress keys:** `session-4/expense-report-spec`,
`session-4/checklist-expense-report`, `session-4/expense-report-verification`

---

### Session 5 of ~13: Employee Onboarding Coverage

**Functional area:** `Employee Onboarding` (2 items: Tabbed Sections,
Advanced Fields).

**Steps:**
1. Create `tests/employee-onboarding.spec.js`. Tabbed-sections test
   switches between tabs, fills values in each, and asserts values
   persist across tab switches. Advanced-fields test exercises
   radios, checkbox groups, dropdowns, and date fields, each through
   the real control (no scripted value setting).
2. Append two items; verify.

**Creates:** `tests/employee-onboarding.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`
**Ends with:** 12 green tests, 12 checklist items.
**Progress keys:** `session-5/onboarding-spec`,
`session-5/checklist-onboarding`, `session-5/onboarding-verification`

---

### Session 6 of ~13: Validation and Feedback Coverage

**Functional area:** `Validation and Feedback` (5 items: Inline
Validation, Submission Flow, Validation Summary, Cross-Field Rules,
Input Mask).

**Steps:**
1. Create `tests/validation.spec.js`. Five tests: triggering and
   clearing required-field errors; disabled state of Save & Mark
   Submitted vs. always-on Save (including the save-toast after a
   draft save with errors); summary-bar counter correctness;
   cross-field rules covering both trip-end-before-start and
   expense-date-outside-trip-range (referencing the spec from
   session 4); input-mask round-trip.
2. This is the largest session — five tests plus five structured
   checklist items. Budget accordingly.
3. Verify.

**Creates:** `tests/validation.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`
**Ends with:** 17 green tests, 17 checklist items.
**Progress keys:** `session-6/validation-spec`,
`session-6/checklist-validation`, `session-6/validation-verification`

---

### Session 7 of ~13: Branding Coverage

**Functional area:** `Branding` (1 item: Branded Shell).

**Steps:**
1. Create `tests/branding.spec.js`. Test loads
   `branded-contact.form.json`, asserts the topbar logo image,
   app-name text, primary color custom-property application, then
   loads `simple-contact.form.json` and asserts the shell returns to
   defaults (no leftover branded styles).
2. Append one item; verify.

**Creates:** `tests/branding.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`
**Ends with:** 18 green tests, 18 checklist items.
**Progress keys:** `session-7/branding-spec`,
`session-7/checklist-branding`, `session-7/branding-verification`

---

### Session 8 of ~13: Accessibility and Keyboard Coverage

**Functional area:** `Accessibility and Keyboard` (3 items: Print
Layout, Keyboard Flow, Readability and Contrast).

**Steps:**
1. Create `tests/accessibility.spec.js`. Print-layout test uses
   `page.emulateMedia({ media: 'print' })` and asserts topbar, nav
   pane, footer, and validation summary are hidden. Keyboard-flow
   test drives a full form entry sequence via keyboard only (Tab,
   Shift+Tab, Enter, Space) and asserts focus visibility. Readability
   is a **judgment item** — the test exercises the sequence to reach
   a verified-live state and asserts reachability; the verdict itself
   remains human.
2. Append three items (one marked `IsJudgmentItem: true` with a
   justification about contrast being human-judgment-first).
3. Verify.

**Creates:** `tests/accessibility.spec.js`
**Touches:** `renderer-uat-coverage-uat-checklist.json`
**Ends with:** 21 green tests, 21 checklist items.
**Progress keys:** `session-8/accessibility-spec`,
`session-8/checklist-accessibility`, `session-8/accessibility-verification`

---

### Session 9 of ~13: Overall Impression + Coverage Close

**Functional area:** `Overall Impression` (1 item: Product Confidence).

**Steps:**
1. Add one judgment item to the checklist for the overall confidence
   call. The Playwright coverage for this item is the full suite
   passing — no dedicated test, but the test runner must green.
2. Run the **entire** `npx playwright test` to green across all
   specs. Any new failure is remediated in this session, not
   deferred.
3. Run `route(task_type='uat-coverage-review', ...)` with the full
   checklist + full spec list as input. **Must return VERIFIED
   before the session can close.** If not, fix the gaps and re-run.
4. Cross-provider `session-verification` on the complete set.
5. Commit and push. This is the **last coverage session**; the
   commit message signals Phase 1 is complete and the human UAT
   phase is about to begin.
6. Do **not** notify the human yet — that happens at the Session 10
   handoff.

**Creates:** nothing new; finalizes checklist.
**Touches:** `renderer-uat-coverage-uat-checklist.json`, possibly
`renderer/index.html`
**Ends with:** 22 green tests, 22 checklist items, `uat-coverage-review`
VERIFIED.
**Progress keys:** `session-9/overall-item`,
`session-9/full-suite-green`, `session-9/uat-coverage-review`,
`session-9/verification`

---

### Phase 2: Human UAT + Remediation Cycles (Sessions 10–13)

Each UAT cycle is two sessions: a handoff session that commits the
checklist, notifies the human, and stops; and a remediation session
that processes the returned checklist and ships fixes. Phase 2 runs
two cycles by default, with a conditional third cycle if pass-2
still surfaces issues.

---

### Session 10 of ~13: Human UAT Pass #1 Handoff

**Steps:**
1. Confirm Phase 1's `uat-coverage-review VERIFIED` verdict still
   holds on the current checklist.
2. Commit any trailing cleanup; ensure `renderer-uat-coverage-uat-
   checklist.json` has all `Passes: false` so the editor shows a
   clean pass.
3. Send the session-complete notification with the **unmistakable**
   UAT-waiting handoff message: checklist path, editor URL
   (`https://darndestdabbler.github.io/uat-checklist-editor/`),
   sample-file paths, and a statement that work is paused pending
   human review.
4. **Stop.** No remediation in this session.

**Creates:** nothing
**Touches:** `renderer-uat-coverage-uat-checklist.json` (cleanup only)
**Ends with:** Checklist handed off; human is the next actor.
**Progress keys:** `session-10/handoff-verification`,
`session-10/handoff-notify`

---

### Session 11 of ~13: Human UAT Pass #1 Remediation

**Prerequisite:** Human has executed the checklist and saved results
inline (`Passes` / `Feedback` populated).

**Steps:**
1. Read the human's completed checklist. Enumerate failed items and
   feedback-bearing items (including `Other` rows).
2. For each failure with a reproducible defect: write a Playwright
   regression test first (red), then fix the renderer code to make
   it green. Verification runs on each fix cluster.
3. For judgment-item feedback (aesthetic, subjective): route to the
   AI router as `analysis` / `architecture` for a recommendation,
   present the proposal to the human before implementing.
4. For "deferred" items (things the human acknowledges are out of
   scope for this set): record them as deferred issues in
   `session-reviews/issues-011.json` and note them in the change-log
   draft.
5. After all remediations, reset all `Passes` in the checklist to
   false (preserve `Feedback` from pass #1 in a sibling pass-1
   archive if the human wants historical record) and commit.

**Creates:** Playwright regression specs under `tests/regressions/`
as needed; possibly `session-reviews/issues-011.json`.
**Touches:** `renderer/index.html`, possibly schemas/samples,
`renderer-uat-coverage-uat-checklist.json`
**Ends with:** All pass-1 defects fixed or explicitly deferred;
checklist reset for pass #2.
**Progress keys:** `session-11/intake`, `session-11/remediation`,
`session-11/regression-tests`, `session-11/verification`

---

### Session 12 of ~13: Human UAT Pass #2 Handoff

Same shape as Session 10. **Stop** after notify.

**Progress keys:** `session-12/handoff-verification`,
`session-12/handoff-notify`

---

### Session 13 of ~13: Human UAT Pass #2 Remediation + Session-Set Close

Same remediation shape as Session 11, plus session-set close:

1. Remediate pass-2 findings.
2. If the human accepts pass-2 as final: generate `change-log.md`
   (using `task_type='summarization'` and `max_tier=1` per the
   Gemini-Pro lesson) and close the session set.
3. If the human requests pass #3: do not close; instead add Sessions
   14 and 15 following the same handoff+remediation pattern, update
   this spec with a one-line "Phase 2 extended by one cycle" note,
   and commit.

**Progress keys:** `session-13/remediation`, `session-13/close-check`,
`session-13/change-log`, `session-13/verification`

---

## Maintenance Rule For Future Sessions

- Every session that edits the checklist must `json.load` the file
  before and after its edit (verifier-truncation lesson).
- Every coverage session must run its spec file to green before
  verifying — a red suite handed to the verifier wastes the call and
  defeats the discipline.
- Any session that finds a real renderer defect during coverage
  authoring fixes it in the same session; defects are not "work for
  later" items when they are caught mid-coverage.
- The last coverage session (9) **must** obtain `uat-coverage-review
  VERIFIED` before human handoff. This is the procedural guard the
  renderer-uat deferred handoff is paying for.
