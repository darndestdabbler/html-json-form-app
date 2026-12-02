# A11y Hardening Spec

> **Purpose:** Promote the renderer's WCAG 2.1 AA commitment from
> stated intent in the project guidance to automated enforcement:
> `@axe-core/playwright` integration, region-level and workflow-level
> focus/tab-order assertions, a print-mode a11y check, and an explicit
> README call-out so the commitment is visible to anyone reading the
> repo.
> **Compliance target:** WCAG 2.1 Level AA. Every assertion in this
> set is calibrated against the Level AA success criteria — Level A
> passes alone do not meet this set's bar, and Level AAA is not
> claimed. Axe-core runs are configured to flag Level AA violations
> as failures.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/a11y-hardening/`
> **Prerequisite:** `repo-rework` session set complete
> (`docs/session-sets/repo-rework/change-log.md` exists). Strategic
> source-of-truth: `docs/planning/rework-proposal.md` §5g.
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set as session set
> 3 of the seven-set rework sequence in `rework-proposal.md` §6,
> scaffolded by `set-scaffolding`.

---

## Project Overview

Today, `docs/planning/project-guidance.md` states WCAG 2.1 AA as the
accessibility baseline (UI Philosophy → Accessibility baseline) and
nothing tests it. The renderer's interactive controls already favor
native HTML, but there is no automated guard against regressions in
focus order, visible focus indicators, color contrast against
brand-supplied palettes, or print-mode legibility.

This set wires three layers of automated accessibility coverage in
the Playwright suite (axe-core for general WCAG violations,
region-level and workflow-level focus assertions for tab-order
behavior, and a print-mode pass for the `@media print` stylesheet)
and surfaces the WCAG 2.1 AA commitment in the README so external
readers know what the repo promises.

The full design — including the reviewer-refined region/workflow
scoping decision (cross-section tab traversal is intentionally
*not* asserted) — lives in `rework-proposal.md` §5g. This spec
references that section rather than duplicating it.

No renderer behavior changes beyond what the new assertions
require. No schema changes. The visible deliverables are a new
`tests/a11y.spec.js`, a new dev dependency, and a README update.

---

## Feature 1: Axe-core integration + focus/tab-order assertions

### Scope

- Add `@axe-core/playwright` to dev dependencies via the
  repo's existing npm channel. No build step is introduced.
- Add `tests/a11y.spec.js`. For each sample form under
  `renderer/samples/`:
  - Open the form in Playwright.
  - Run axe-core against the loaded DOM.
  - Assert zero violations at impact level **serious** or
    **critical**. Lower-severity violations are recorded as
    warnings (printed to the test log; not a failure).
- Region-level focus/tab-order assertions, per
  `rework-proposal.md` §5g:
  - Inside a non-tabbed section, pressing Tab cycles through
    the section's interactive controls in the order their
    `fieldId` values appear in the schema.
  - Repeating-row controls (add row / remove row) are
    reachable from inside the row's last field, but are
    asserted **outside** the section's primary sequence —
    they are the row's own affordance, not part of section
    flow.
- Workflow-level focus assertions:
  - **First interaction:** on form load, the first focusable
    element after the topbar's Open / Save buttons is the
    first field of the first visible section. (If an
    `accessCode` gate is active — landing later in set 5 —
    that input is the first focusable element. This spec
    only asserts the no-gate case; the gated case is the
    `access-code-gate` set's responsibility, noted here for
    cross-set awareness.)
  - **Completed form:** tabbing past the last field lands on
    the Save / Save & Mark Submitted topbar controls in that
    order.
- Cross-section tab traversal is **explicitly not asserted.**
  Section boundaries are navigation boundaries — moving
  between sections is a user-driven act (clicking a nav
  entry, the next-section button, etc.), not a tab-key
  outcome.

### Standards

- Tests use the same fixture and entry points humans use; no
  direct route navigation past UI controls (per the existing
  Workflow Expectations convention "tests must use the same
  user entry points a human uses").
- Axe-core assertions use a stable rule-set version (pinned
  via the package version) so a future axe-core release does
  not retroactively fail the suite.
- Region-level assertions iterate over each section type in
  the active fixture so the assertion covers standard,
  repeating, and tabbed sections.
- The new spec file follows the existing two-space-indent,
  single-quote, semicolon style of `tests/*.spec.js`.

---

## Feature 2: Print-mode a11y + focus-visibility custom assertion + README commitment

### Scope

- Print-mode a11y check (Playwright `emulateMedia({ media:
  'print' })` or equivalent):
  - All text in the printed view is **at least 9pt**.
  - The brand-color combinations declared in the schema
    (`colors.primary`, `colors.surface`, `colors.onSurface`,
    plus the secondary/danger additions introduced in set 7)
    clear WCAG 2.1 AA contrast in the print stylesheet.
  - The print stylesheet's structural elements (section
    headers, field labels, field values) remain readable when
    brand colors are extreme.
- Focus-visibility custom assertion supplementing axe-core:
  - For each interactive element on a representative sample,
    apply focus and verify the visible focus indicator has at
    least **3:1 contrast** against the element's background.
  - This catches focus-ring regressions that axe-core does
    not score (axe-core covers most focus-related rules but
    contrast of the *focus ring itself* is not one of them in
    every rule-set version).
- README update:
  - Add a short, explicit "Accessibility commitment" section.
  - Name WCAG 2.1 AA as the baseline.
  - Name the `tests/a11y.spec.js` spec and the
    `@axe-core/playwright` package so readers know the
    commitment is enforced, not aspirational.
  - Link to the relevant principle in
    `docs/planning/project-guidance.md` (UI Philosophy →
    Accessibility baseline).

### Standards

- README narrative is generated via the router using
  `route(task_type="summarization", max_tier=1)` per the
  Workflow Expectations convention. The orchestrator supplies
  the current README, the v2 proposal §5g extract, and the
  project-guidance accessibility paragraph as inputs; the
  router emits the new section's prose for direct integration.
- Print-mode assertions reuse the same sample fixtures the
  full Playwright suite already loads, plus one fixture
  exercising the brand-color extension surface (a sample with
  custom `colors.*` values).
- The focus-visibility custom assertion lives alongside the
  existing Playwright utilities; it is a thin helper exported
  from a `tests/utils/focus-contrast.js` (or similar) so other
  specs can reuse it.

---

## Session Plan

### Session 1 of 2: Axe-core integration + region/workflow focus assertions

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md` §5g** and confirm
   the scope below matches it. If anything diverges, the proposal
   wins and the spec is corrected (per
   `set-scaffolding/spec.md` Maintenance Rules).
2. **Add `@axe-core/playwright` to dev dependencies.** Pin a
   specific minor version. Record the choice in the package
   manifest's existing dependency list — no new build step.
3. **Create `tests/a11y.spec.js`** with the per-sample axe-core
   pass. Route the spec-skeleton draft via
   `route(task_type="test-generation")`; the orchestrator
   reviews, fixes paths and selectors, and integrates.
4. **Implement region-level focus/tab-order assertions** in the
   same spec. Cover standard, repeating, and tabbed section
   types. Repeating-row controls reachable but outside the
   section's primary sequence.
5. **Implement workflow-level focus assertions** (first-
   interaction and completed-form). Defer the gated-form case
   to `access-code-gate` set 5 with an inline comment in the
   spec referencing that set by name.
6. **Playwright run.** `npx playwright test`. Resolve any
   regressions before moving on. The full suite (existing
   four specs plus the new a11y spec) must be green.
7. **Cross-provider session verification** via
   `route(task_type="session-verification")`. Include
   `tests/a11y.spec.js`, the package-manifest diff, and the
   §5g extract from the proposal. Disclose that print-mode
   a11y and the README commitment land in session 2 and are
   intentionally out of scope here.
8. **Commit + push + notify.** Message: "Session 1 of 2
   (a11y-hardening): axe-core integration + focus/tab-order
   assertions".

**Creates:** `tests/a11y.spec.js`,
`docs/session-sets/a11y-hardening/session-reviews/session-001.md`.
**Touches:** the package manifest (whichever file pins dev
dependencies in this repo at the time of execution).
**Ends with:** axe-core runs against every sample on every
suite run. Region-level and workflow-level focus assertions
in place. Playwright green. Verification VERIFIED.
**Progress keys:** `session-1/proposal-reread`,
`session-1/axe-dependency`, `session-1/a11y-spec-skeleton`,
`session-1/region-focus`, `session-1/workflow-focus`,
`session-1/playwright`, `session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 2: Print-mode a11y + focus-visibility helper + README commitment + set close

**Steps:**

1. **Re-read `rework-proposal.md` §5g** one more time and
   reconcile any drift introduced in session 1.
2. **Implement the focus-visibility custom assertion** as a
   helper under `tests/utils/` (filename at orchestrator's
   discretion; `focus-contrast.js` is the suggested name).
   Cover the representative sample's interactive elements.
3. **Implement the print-mode a11y check.** Use Playwright's
   `emulateMedia({ media: 'print' })` (or equivalent). Assert
   minimum 9pt text and AA contrast against the schema's
   declared `colors.*` palette.
4. **Add a print-mode fixture** under `renderer/samples/` if
   the existing samples don't exercise enough of the
   `colors.*` surface; otherwise reuse.
5. **Author the README "Accessibility commitment" section**:
   route the prose draft via
   `route(task_type="summarization", max_tier=1)` with the
   current README, the §5g extract, and the project-guidance
   accessibility paragraph as inputs. Integrate the result into
   `README.md`.
6. **Pre-validate any large fixture JSON in the orchestrator**
   (`json.load`) before sending it to the verifier, per the
   `Verifier Truncation` convention in
   `docs/planning/project-guidance.md`.
7. **Playwright run.** Full suite green.
8. **Cross-provider session verification.** Include the
   focus-visibility helper, the print-mode assertions, the
   README diff, and the §5g extract.
9. **Generate `change-log.md` for the `a11y-hardening` set**
   via `route(task_type="summarization", max_tier=1)`. Last
   session of the set, so the change-log lands with this
   session's commit (per workflow Step 8).
10. **Commit + push + notify.** Message: "Session 2 of 2
    (a11y-hardening): print-mode a11y + README commitment +
    set close".
11. **Step 9 reorganization review** (post-notify) per the
    workflow. Likely candidates: a focus-contrast helper
    pattern may be worth promoting to project-guidance
    Conventions if its design becomes reusable across other
    sets; the review is mandatory either way.

**Creates:**
`docs/session-sets/a11y-hardening/change-log.md`,
`docs/session-sets/a11y-hardening/session-reviews/session-002.md`,
`tests/utils/focus-contrast.js` (or similarly named helper).
**Touches:** `tests/a11y.spec.js`, `README.md`, possibly
`renderer/samples/` (a brand-color fixture if needed).
**Ends with:** Set `a11y-hardening` marked complete with a
change-log. axe-core, region/workflow focus, print-mode a11y,
and focus-visibility all under automated enforcement. README
makes the WCAG 2.1 AA commitment explicit. Playwright green.
Reorganization review complete.
**Progress keys:** `session-2/proposal-reread`,
`session-2/focus-visibility-helper`,
`session-2/print-mode-a11y`, `session-2/print-fixture`,
`session-2/readme-commitment`, `session-2/json-prevalidate`,
`session-2/playwright`, `session-2/verification`,
`session-2/change-log`, `session-2/commit-push-notify`,
`session-2/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **The `rework-proposal.md` §5g is canonical.** When this spec and
  the proposal disagree about scope, the proposal wins and the spec
  is corrected. New questions go to a future proposal revision, not
  into the spec by stealth.
- **No renderer behavior or schema change.** The only renderer-side
  edits are those required to make a passing assertion possible
  (e.g., adding a focus ring where one is missing). Anything that
  alters validation, branding, print output, or schema shape is out
  of scope and belongs to the corresponding later set.
- **No deletion or schema-field rename in this set.** Therefore no
  special verifier disclosure is required on those grounds.
- **Manual review checkpoint is NOT required for this set** (per
  the named scope of the `Manual Review For Visual And
  Trust-Sensitive Output Changes` Principle in
  `docs/planning/project-guidance.md`). Sets 4-7 carry the
  manual-review obligation; this set's surface is automated
  accessibility coverage.
- **The disabled-state test pattern from the lessons-learned
  conventions applies here.** Where an assertion checks that a
  control is absent, hidden, or unfocusable under a specific
  state, target the state whose product definition mandates that
  absence — not a feature flag or role that could later flip. The
  gated-form case in session 1 is the obvious example: the
  no-gate workflow-level assertion is positive ("first input
  receives focus"); the gated case is deferred to set 5's spec
  rather than encoded as a "this should not be reachable" guard
  here.
- **Playwright pass-condition for the set:** the full
  `npx playwright test` suite is green at the end of every session.
  Axe-core failures at impact level **serious** or **critical**
  count as failures; lower-severity violations are warnings only.
  Tab-order, focus-visibility, and print-mode assertions are hard
  failures.
- **Route narrative prose via `route(task_type="summarization",
  max_tier=1)`** per the existing Workflow Expectations convention
  — applies to the README commitment paragraph and the change-log
  generation. Spec authoring itself is not routed; this set
  authors none.

End of spec.
