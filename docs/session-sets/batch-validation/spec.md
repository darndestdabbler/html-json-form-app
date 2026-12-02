# Batch Validation Spec

> **Purpose:** Turn prefilled-`.form.json` review into the renderer's
> first-class workflow: surface every validation issue immediately on
> load, mark AI-suggested fields with a `requiresHumanReview` flag,
> and add the validation operators AI engines tend to violate.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/batch-validation/`
> **Prerequisite:** `repo-rework` session set complete
> (`docs/session-sets/repo-rework/change-log.md` exists). Strategic
> source-of-truth: `docs/planning/rework-proposal.md` §5b.
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set as session set
> 2 of the seven-set rework sequence in `rework-proposal.md` §6,
> scaffolded by `set-scaffolding`.

---

## Project Overview

The user's working assumption: a `.form.json` typically arrives at the
renderer **already populated by an AI engine**. The human's job is to
confirm correctness, not to type the form from scratch. That changes
the renderer's center of gravity: validation feedback must be a
first-impression artifact, not something the user discovers by
clicking around.

The renderer already has `revalidateAllFields()` (around line 2629 of
`renderer/index.html`) that walks every entry and accumulates errors
into a summary bar — but it only fires on interaction. This set
re-wires the trigger so the summary is the first thing the human
sees, adds the per-field `requiresHumanReview` flag and its
purge-on-submit lifecycle, and extends the schema's `validation`
operator vocabulary with the three operators AI engines tend to
violate (`notIn`, `oneOfFields`, `crossFieldEquals`).

The full design and rationale (including the Gemini-review-refined
purge-on-submit semantics) live in `rework-proposal.md` §5b. This
spec references that section rather than duplicating it; the
proposal is the single source of truth for every design decision.

No print-output, branding, sanitizer, or access-code work happens
in this set. Those land in sets 4-7.

---

## Feature 1: Prefilled-load validation surface + new operators

### Scope

- On every form load (open, drag-drop, or sample-load), invoke
  `revalidateAllFields()` immediately and render the validation
  summary **prominently** when errors are present, even if the
  user has not yet touched the form.
- Introduce a non-modal **"Pre-fill issues"** panel that:
  - Groups errors by section.
  - Links each issue to the offending field (focus + scroll).
  - Reports counts in a single human-readable line, e.g.
    *"12 fields need review, 3 of which are required."*
- Extend the schema's `validation` block with three new operators:
  - `notIn` — fails when the value matches any element of a
    forbidden list.
  - `oneOfFields` — fails unless the value matches the current
    value of at least one named sibling field.
  - `crossFieldEquals` — fails unless the value equals the
    current value of a named sibling field.
- Each new operator must be representable both in the schema
  (`schemas/form-schema.json`) and inside the renderer's
  `validateField()` implementation, with parity between the two.

### Standards

- New operator definitions follow the existing schema casing rules
  (`camelCase` field keys). Operators document their failure
  message via `validation.message`, matching existing operators.
- The pre-fill issues panel uses the existing CSS custom-property
  tokens for error treatments; no ad-hoc color or spacing.
- The panel is keyboard operable: each grouped issue is a button
  or link that focuses the offending field and uses
  `:focus-visible` to expose the focus ring.
- Strict unit tests cover the three new operators on pure data;
  DOM-level integration tests cover the panel's grouping and
  click-to-focus behavior; Playwright covers the load-time
  appearance with a deliberately-broken sample.

---

## Feature 2: `requiresHumanReview` flag + purge-on-submit lifecycle

### Scope

- Add a per-field `requiresHumanReview` flag to the schema
  (default `false`). When set on a populated field, the renderer
  treats the value as *AI-suggested* until the human either
  edits the field or explicitly confirms it.
- Renderer affordances:
  - Visible "AI-suggested, please confirm" treatment on flagged
    fields, sourced from the design tokens (no new ad-hoc
    color).
  - Per-field accept control beside the field.
  - A topbar **"Confirm all reviewed"** action that clears every
    flag at once, gated by an "Are you sure?" confirmation
    dialog.
- Lifecycle on save (per `rework-proposal.md` §5b, Gemini-refined):
  - On plain **Save** (draft): `requiresHumanReview` flags are
    preserved in the saved `.form.json` so the next open can
    continue the review.
  - On **Save & Mark Submitted**: every `requiresHumanReview`
    flag is purged from the saved JSON. Submission *is* the
    human certification; a downstream consumer reading a
    submitted form must never see leftover review flags.
- The submit action is blocked while any `requiresHumanReview`
  flag remains; the global "N fields still need review" badge is
  the block reason. Plain Save remains available for drafts.
- The submit-block is the UX guard (authorized by
  `rework-proposal.md` §7 risk-table mitigation); the purge is a
  defensive data-integrity backup that executes on the same code
  path. In a well-behaved flow the purge strips nothing because
  the block prevented submission until all flags were already
  cleared — but the purge is the contract enforcement, so it
  ships even when the block is the proximate cause of correctness.

### Standards

- Saving must not mutate the in-memory form state — emit a new
  object per the JavaScript convention in
  `docs/planning/project-guidance.md`.
- The purge step is a pure transformation function over the
  outbound JSON so it can be strict-unit-tested without DOM
  setup.
- The submit-block badge and per-field confirm control both meet
  WCAG 2.1 AA contrast against background.
- A Playwright assertion loads a freshly-submitted form and
  confirms the pre-fill-issues panel is empty even when the
  original prefill carried `requiresHumanReview` flags (the
  proposal's stated regression guard for this set).

---

## Feature 3: Validation summary UI polish + regression coverage

### Scope

- Validation summary UI polish: persistent count badge in the
  topbar that links to the pre-fill issues panel; consistent
  empty/error/submitted states; reasonable behavior when the
  form has zero issues from the start.
- Full Playwright coverage for the new flows:
  - Pre-fill issues panel appears on load with a broken sample.
  - New validation operators (`notIn`, `oneOfFields`,
    `crossFieldEquals`) trip and clear correctly.
  - `requiresHumanReview` lifecycle: draft preserves flags;
    submit purges them; submit is blocked while flags remain.
  - Click-to-focus on a grouped issue moves keyboard focus to
    the offending field.
- One deliberately-broken sample form added under
  `renderer/samples/` (small, isolated) so the load-time pre-fill
  panel has a fixture and the human can manually reproduce.

### Standards

- New tests live under `tests/batch-validation.spec.js` (or
  smaller per-feature spec files if the orchestrator prefers a
  split — the convention is one spec file per feature area).
- No change to the existing Playwright fixtures or
  `playwright.config.js`.
- The Playwright suite as a whole stays green across all three
  sessions.

---

## Session Plan

### Session 1 of 3: Pre-fill validation surface + new operators

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md` §5b** and confirm
   the scope below matches it. If anything diverges, the proposal
   wins and the spec is corrected (per
   `set-scaffolding/spec.md` Maintenance Rules).
2. **Wire `revalidateAllFields()` to fire on every form load** in
   `renderer/index.html`. Ensure the existing on-interaction call
   sites remain.
3. **Implement the "Pre-fill issues" panel** (markup, styling
   via existing tokens, keyboard operability, click-to-focus).
4. **Add the three new validation operators** (`notIn`,
   `oneOfFields`, `crossFieldEquals`) in the renderer's
   `validateField()` function.
5. **Extend `schemas/form-schema.json`** with the three new
   operators. Document each operator's `validation.message`
   default and example in the schema and in `schemas/README.md`.
6. **Author unit tests** for the three new operators (pure data
   in / boolean out). Route the test-skeleton draft via
   `route(task_type="test-generation")`; the orchestrator
   reviews and integrates.
7. **Playwright run.** `npx playwright test`. Resolve any
   regressions before moving on.
8. **Cross-provider session verification** via
   `route(task_type="session-verification")`. Include the
   renderer diff, the schema diff, and the §5b extract from the
   proposal. Disclose that `requiresHumanReview` work lands in
   session 2 and is intentionally out of scope here.
9. **Commit + push + notify.** Message: "Session 1 of 3
   (batch-validation): pre-fill validation surface + new
   operators".

**Creates:** `tests/batch-validation.spec.js` (or split per the
session's judgment),
`docs/session-sets/batch-validation/session-reviews/session-001.md`,
`renderer/samples/broken-prefill.form.json` (or similar — the
deliberately-broken sample referenced in Feature 3 may land here
or in session 3, the orchestrator decides).
**Touches:** `renderer/index.html`, `schemas/form-schema.json`,
`schemas/README.md`.
**Ends with:** Pre-fill issues panel renders on load. Three new
operators implemented and unit-tested. Playwright green.
Verification VERIFIED.
**Progress keys:** `session-1/proposal-reread`,
`session-1/load-trigger`, `session-1/issues-panel`,
`session-1/new-operators-renderer`,
`session-1/new-operators-schema`, `session-1/operator-unit-tests`,
`session-1/playwright`, `session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 3: `requiresHumanReview` flag + purge-on-submit

**Steps:**

1. **Re-read `rework-proposal.md` §5b** for the
   purge-on-submit semantics and the global "N fields still need
   review" badge requirement.
2. **Extend `schemas/form-schema.json`** with the per-field
   `requiresHumanReview` flag (boolean, default false). Update
   `schemas/README.md` with the lifecycle note (preserved on
   draft, purged on submit).
3. **Implement the flagged-field treatment** in the renderer
   using existing design tokens. Per-field accept control plus
   the topbar "Confirm all reviewed" action with the "Are you
   sure?" guard.
4. **Implement the purge transformation** as a pure outbound-JSON
   function so it can be strict-unit-tested without DOM setup.
5. **Wire the submit-block badge** that prevents Save & Mark
   Submitted while any flag remains; plain Save remains
   available for drafts.
6. **Tests:** unit tests for the purge function; DOM-level
   integration tests for the flagged-field affordances; Playwright
   for the full lifecycle (draft preserves, submit purges, submit
   blocked while flags remain). Route the test-skeleton draft via
   `route(task_type="test-generation")`.
7. **Playwright run.**
8. **Cross-provider session verification.** Include the
   renderer/schema diffs and a brief excerpt of session 1's
   panel implementation so the verifier can confirm the new
   submit-block badge wires into the same panel coherently.
9. **Commit + push + notify.** Message: "Session 2 of 3
   (batch-validation): requiresHumanReview flag + purge-on-submit".

**Creates:**
`docs/session-sets/batch-validation/session-reviews/session-002.md`.
**Touches:** `renderer/index.html`, `schemas/form-schema.json`,
`schemas/README.md`, `tests/batch-validation.spec.js` (extended).
**Ends with:** `requiresHumanReview` lifecycle implemented end-to-
end. Submit blocked while flags remain. Playwright green.
Verification VERIFIED.
**Progress keys:** `session-2/proposal-reread`,
`session-2/schema-flag`, `session-2/flagged-treatment`,
`session-2/purge-transform`, `session-2/submit-block`,
`session-2/tests`, `session-2/playwright`,
`session-2/verification`, `session-2/commit-push-notify`.

---

### Session 3 of 3: Summary UI polish + regression coverage + set close

**Steps:**

1. **Re-read `rework-proposal.md` §5b** one more time and
   reconcile any drift introduced across sessions 1-2.
2. **Validation summary UI polish.** Persistent topbar count
   badge linking to the pre-fill issues panel. Consistent
   empty/error/submitted states. Reasonable behavior on a clean
   prefilled form.
3. **Regression Playwright spec**: load a freshly-submitted form
   (one whose original prefill had `requiresHumanReview` flags)
   and assert the pre-fill-issues panel is empty — the
   proposal's stated regression guard for this set.
4. **Broken-sample fixture** added under `renderer/samples/` if
   not already in place from session 1. Used by the load-time
   panel test and available for human manual reproduction.
5. **Pre-validate any large fixture JSON in the orchestrator**
   (`json.load`) before sending it to the verifier, per the
   `Verifier Truncation` convention in
   `docs/planning/project-guidance.md`.
6. **Playwright run.**
7. **Cross-provider session verification.** Include the new
   regression spec, the broken-sample fixture, and the §5b
   extract.
8. **Generate `change-log.md` for the `batch-validation` set**
   via `route(task_type="summarization", max_tier=1)`. This is
   the last session of the set, so the change-log lands with
   this session's commit (per workflow Step 8).
9. **Commit + push + notify.** Message: "Session 3 of 3
   (batch-validation): summary polish + regression coverage +
   set close".
10. **Step 9 reorganization review** (post-notify) per the
    workflow. Likely candidates: none specific to this set,
    but the review is mandatory even when the output is "no
    changes recommended."

**Creates:**
`docs/session-sets/batch-validation/change-log.md`,
`docs/session-sets/batch-validation/session-reviews/session-003.md`,
possibly `renderer/samples/broken-prefill.form.json` (if not
created in session 1).
**Touches:** `renderer/index.html`,
`tests/batch-validation.spec.js`.
**Ends with:** Set `batch-validation` marked complete with a
change-log. Pre-fill validation flow is the renderer's first-
impression artifact. Playwright green. Reorganization review
complete.
**Progress keys:** `session-3/proposal-reread`,
`session-3/summary-polish`, `session-3/regression-spec`,
`session-3/broken-sample`, `session-3/json-prevalidate`,
`session-3/playwright`, `session-3/verification`,
`session-3/change-log`, `session-3/commit-push-notify`,
`session-3/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **The `rework-proposal.md` §5b is canonical.** When this spec and
  the proposal disagree about scope, the proposal wins and the spec
  is corrected. New questions go to a future proposal revision, not
  into the spec by stealth.
- **`requiresHumanReview` is additive — no deletion, no rename.**
  Existing samples and consumers must still load cleanly. There is
  no schema-field deletion or rename in this set, so no special
  verifier disclosure is required on those grounds.
- **The submit-block contract is load-bearing.** A submitted
  `.form.json` must never carry `requiresHumanReview` flags. Session
  2's purge transform is the single point of enforcement; session
  3's regression spec is the guard. If either lapses, the set has
  not earned its close.
- **Manual review checkpoint is NOT required for this set** (per
  the named scope of the `Manual Review For Visual And
  Trust-Sensitive Output Changes` Principle in
  `docs/planning/project-guidance.md`). This set's surface is form
  validation feedback, not print output, branding, the sanitizer
  allowlist, or the access-code unlock flow. Sets 4-7 carry the
  manual-review obligation.
- **Playwright pass-condition for the set:** the full
  `npx playwright test` suite is green at the end of every session.
  The existing four spec files (`navigation.spec.js`,
  `open-and-save.spec.js`, `simple-contact.spec.js`,
  `smoke.spec.js`) plus the new `batch-validation.spec.js`
  collectively pass with zero failures and zero skips that the
  orchestrator did not deliberately introduce and disclose.
- **Route narrative prose via `route(task_type="summarization",
  max_tier=1)`** per the existing Workflow Expectations convention
  — applies to change-log generation in session 3. Spec authoring
  itself is not routed; this set authors none.

End of spec.
