# Set Scaffolding Spec

> **Purpose:** Author the per-set `spec.md` and `session-state.json`
> files for the six queued post-rework session sets so that all
> future work in this repo is governed by an explicit session set
> before any session is executed.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/set-scaffolding/`
> **Prerequisite:** `repo-rework` session set complete
> (`docs/session-sets/repo-rework/change-log.md` exists). Strategic
> source-of-truth: `docs/planning/rework-proposal.md` v2.
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set after
> `repo-rework` closed, with the framing "we need to create the
> session sets for all remaining work for html-json-form-app; I don't
> want to start any work that isn't governed by session sets."

---

## Project Overview

The `repo-rework` set queued six further session sets in
`docs/planning/rework-proposal.md` §6:

| Order | Name | Source section |
|---|---|---|
| 2 | `batch-validation` | §5b |
| 3 | `a11y-hardening` | §5g |
| 4 | `print-and-archive` | §5f |
| 5 | `access-code-gate` | §5d |
| 6 | `sanitized-html` | §5a (HTML slice) |
| 7 | `controls-and-branding-polish` | §5a (controls remainder) + §5e |

None of these sets has a `spec.md` yet. The rework proposal carries
the design content; this set translates each §5 section plus the §6
sequencing row into a fully-fledged `spec.md` matching the structure
of `docs/session-sets/repo-rework/spec.md` (frontmatter blockquote,
Project Overview, per-feature Scope + Standards, numbered Session
Plan with steps and progress keys, Maintenance Rules).

No renderer or schema behavior changes in this set. The deliverables
are docs only: six `spec.md` files and six `session-state.json` files.

---

## Feature 1: Spec authoring for sets 2-4

### Scope

For each of `batch-validation`, `a11y-hardening`, `print-and-archive`:

- Create `docs/session-sets/<name>/spec.md` matching the
  `repo-rework/spec.md` format (~120-200 lines per spec).
- Create `docs/session-sets/<name>/session-state.json` with
  `status: "not-started"` and `lifecycleState: null`.
- Each spec's Project Overview cites the corresponding rework-proposal
  §5x section as the design source-of-truth so future orchestrators
  read the proposal alongside the spec.

### Standards

- Per spec, the `Session Plan` must:
  - Match the session count in `rework-proposal.md` §6
    (`batch-validation`: 3, `a11y-hardening`: 2, `print-and-archive`: 2).
  - List numbered steps per session with progress keys.
  - Identify routed reasoning calls explicitly (which `task_type`,
    when `max_tier=1` is needed per the new Workflow Expectations
    convention).
  - Identify which session triggers the new `Manual Review For Visual
    And Trust-Sensitive Output Changes` Principle (sets 4-7 all do
    per the principle's named scope; set 2 and 3 do not).
- Per spec, Maintenance Rules section names:
  - Any deletion or schema-field rename that needs verifier
    disclosure.
  - The Playwright pass-condition for the set.
- Specs are authored directly by the orchestrator using the proposal
  as source. Spec authoring is not routed — Gemini Flash hallucinated
  paths twice in `repo-rework` Session 3 on similar tasks, and a
  buggy spec creates downstream bugs across multiple future sessions.
- The Playwright suite must stay green (this set only touches
  `docs/session-sets/`, so this is a no-op confirmation).

---

## Feature 2: Spec authoring for sets 5-7

### Scope

For each of `access-code-gate`, `sanitized-html`,
`controls-and-branding-polish`:

- Same deliverables as Feature 1: `spec.md` + `session-state.json`
  per set.
- These specs are higher-risk because they introduce schema additions
  (`accessCode` block, `questionHtml` per-field property, new
  `html-block` and `richtext` field types) that affect every existing
  sample and every future producer. The spec must call out the
  schema additions explicitly so future orchestrators can plan
  test-fixture updates from the spec alone.

### Standards

- Same authoring standards as Feature 1.
- Per spec, the `Session Plan` must match the session count in
  `rework-proposal.md` §6 (`access-code-gate`: 2, `sanitized-html`:
  2, `controls-and-branding-polish`: 3).
- The `sanitized-html` spec must reference the DOMPurify scaffolding
  shipped in `repo-rework` Session 3 (`scripts/update-dompurify.ps1`
  / `.sh`) and the `PENDING-SET-6-PIN-BEFORE-FIRST-RUN` placeholder
  SHA that this set's first session must pin to a real value.
- The `access-code-gate` spec must reference the renderer's planned
  schema doc paragraph (verbatim security-boundary statement from
  proposal §5d) and must include the manual-review checkpoint
  required by the `Manual Review For Visual And Trust-Sensitive
  Output Changes` Principle.

---

## Session Plan

### Session 1 of 2: Specs for `batch-validation`, `a11y-hardening`, `print-and-archive`

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md`** §5b, §5g, §5f, and
   the §6 sequencing row for each of sets 2, 3, 4. Note any
   open-question items in §10 of the proposal that affect spec scope.
2. **Author `docs/session-sets/batch-validation/spec.md`** following
   the `repo-rework/spec.md` structure. Three sessions, scope per §5b:
   prefilled-load validation surface, `requiresHumanReview` flag (with
   purge-on-submit semantics), new validation operators (`notIn`,
   `oneOfFields`, `crossFieldEquals`), validation summary UI.
3. **Author `docs/session-sets/batch-validation/session-state.json`**
   with `status: "not-started"`, `lifecycleState: null`,
   `totalSessions: 3`.
4. **Author `docs/session-sets/a11y-hardening/spec.md`** following
   the same structure. Two sessions, scope per §5g: `@axe-core/playwright`
   integration, region-level + workflow-level focus/tab-order
   assertions, print-mode a11y check, README WCAG 2.1 AA commitment
   call-out.
5. **Author `docs/session-sets/a11y-hardening/session-state.json`**
   (`totalSessions: 2`).
6. **Author `docs/session-sets/print-and-archive/spec.md`** following
   the same structure. Two sessions, scope per §5f: print-stylesheet
   audit + Print/Save-as-PDF button, rendered-footer provenance with
   `deterministicStringify` + Web Crypto SHA-256, optional Export-for-
   archive two-step flow, manual-review checkpoint.
7. **Author `docs/session-sets/print-and-archive/session-state.json`**
   (`totalSessions: 2`).
8. **Playwright run** to confirm test infrastructure unchanged.
9. **Cross-provider session verification** via
   `route(task_type="session-verification")`. Include all three new
   `spec.md` files and the relevant §5b/§5g/§5f extracts from the
   proposal so the verifier can confirm faithful translation.
10. **Commit + push + notify.** Message: "Session 1 of 2
    (set-scaffolding): specs for batch-validation, a11y-hardening,
    print-and-archive".

**Creates:** `docs/session-sets/batch-validation/spec.md`,
`docs/session-sets/batch-validation/session-state.json`,
`docs/session-sets/a11y-hardening/spec.md`,
`docs/session-sets/a11y-hardening/session-state.json`,
`docs/session-sets/print-and-archive/spec.md`,
`docs/session-sets/print-and-archive/session-state.json`,
`docs/session-sets/set-scaffolding/activity-log.json`,
`docs/session-sets/set-scaffolding/session-reviews/session-001.md`.
**Touches:** `docs/session-sets/set-scaffolding/session-state.json`.
**Ends with:** Three new session sets scaffolded; Playwright green;
verification VERIFIED; one commit pushed.
**Progress keys:** `session-1/proposal-reread`,
`session-1/batch-validation-spec`, `session-1/batch-validation-state`,
`session-1/a11y-hardening-spec`, `session-1/a11y-hardening-state`,
`session-1/print-and-archive-spec`, `session-1/print-and-archive-state`,
`session-1/playwright`, `session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 2: Specs for `access-code-gate`, `sanitized-html`, `controls-and-branding-polish`

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md`** §5d, §5a (the HTML
   slice and the controls remainder), §5e, and the §6 sequencing rows
   for sets 5, 6, 7. Confirm the verbatim security-boundary statement
   from §5d that the `access-code-gate` spec must reproduce.
2. **Author `docs/session-sets/access-code-gate/spec.md`** following
   the `repo-rework/spec.md` structure. Two sessions, scope per §5d:
   `accessCode` schema block (hashAlgorithm, hash, unlockMessage,
   lockedSections), browser-side hashing via Web Crypto with
   constant-time comparison, URL-param `?code=<guid>` and paste-flow
   unlock paths, schema doc paragraph carrying the verbatim
   security-boundary statement, manual-review checkpoint.
3. **Author `docs/session-sets/access-code-gate/session-state.json`**
   (`totalSessions: 2`).
4. **Author `docs/session-sets/sanitized-html/spec.md`** following the
   same structure. Two sessions, scope per §5a HTML slice:
   `questionHtml` per-field property, new `html-block` field type,
   inlined DOMPurify (initial pinning of `update-dompurify.*` scripts'
   placeholder SHA), `RETURN_DOM_FRAGMENT` + `appendChild` injection
   pattern, allowlist tuning, sanitization-removal dev logging,
   manual-review checkpoint.
5. **Author `docs/session-sets/sanitized-html/session-state.json`**
   (`totalSessions: 2`).
6. **Author `docs/session-sets/controls-and-branding-polish/spec.md`**
   following the same structure. Three sessions, scope per §5a remainder
   + §5e: `richtext` field type behind a schema flag, repeating-section
   min/max with inline error, `colors.secondary` / `colors.danger` +
   `footer.text` + `footer.html` (sanitized) + `favicon` branding
   additions, contrast-validation warnings in the validation summary,
   manual-review checkpoint.
7. **Author `docs/session-sets/controls-and-branding-polish/session-state.json`**
   (`totalSessions: 3`).
8. **Playwright run** to confirm test infrastructure unchanged.
9. **Cross-provider session verification.** Include all three new
   `spec.md` files and the §5a/§5d/§5e extracts from the proposal.
10. **Generate `change-log.md` for the `set-scaffolding` set** via
    `route(task_type="summarization", max_tier=1)`. This is the last
    session of the set, so the change-log lands with this session's
    commit.
11. **Commit + push + notify.** Message: "Session 2 of 2
    (set-scaffolding): specs for access-code-gate, sanitized-html,
    controls-and-branding-polish + set close".
12. **Step 9 reorganization review** (post-notify) per the workflow.
    Likely candidates: none specific to this set, but the review is
    mandatory even when the output is "no changes recommended."

**Creates:** `docs/session-sets/access-code-gate/spec.md`,
`docs/session-sets/access-code-gate/session-state.json`,
`docs/session-sets/sanitized-html/spec.md`,
`docs/session-sets/sanitized-html/session-state.json`,
`docs/session-sets/controls-and-branding-polish/spec.md`,
`docs/session-sets/controls-and-branding-polish/session-state.json`,
`docs/session-sets/set-scaffolding/change-log.md`,
`docs/session-sets/set-scaffolding/session-reviews/session-002.md`.
**Touches:** `docs/session-sets/set-scaffolding/session-state.json`,
`docs/session-sets/set-scaffolding/activity-log.json`.
**Ends with:** Three more session sets scaffolded (six total); set
`set-scaffolding` marked complete; Playwright green; verification
VERIFIED; commit pushed; reorganization review complete.
**Progress keys:** `session-2/proposal-reread`,
`session-2/access-code-gate-spec`, `session-2/access-code-gate-state`,
`session-2/sanitized-html-spec`, `session-2/sanitized-html-state`,
`session-2/controls-and-branding-polish-spec`,
`session-2/controls-and-branding-polish-state`,
`session-2/playwright`, `session-2/verification`,
`session-2/change-log`, `session-2/commit-push-notify`,
`session-2/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **Specs are authored directly, not routed.** Each `spec.md` is
  ~150 lines of structured, file-path-bearing content where Gemini
  Flash has already hallucinated path errors twice this branch.
  The orchestrator writes specs from the proposal text in context.
  This is one of the legitimate "more than 50 lines but mechanical"
  exceptions to the Delegation Discipline.
- **The rework-proposal is canonical.** When the spec and the proposal
  disagree about scope, the proposal wins and the spec is corrected.
  When neither addresses a question, surface it to the human rather
  than improvise — the proposal §10 already lists eight open
  questions; new ones go to a future proposal revision, not into a
  spec by stealth.
- **Each generated spec's Session Plan must be executable.** The
  orchestrator that starts `batch-validation` Session 1 should be
  able to read `batch-validation/spec.md` alone (plus the proposal
  it cites) and execute. If a step would require the orchestrator to
  re-design something, the spec is underspecified.
- **No renderer or schema behavior changes in `set-scaffolding`.**
  This set's surface is `docs/session-sets/` only. Any temptation to
  start a feature implementation during a scaffolding session is a
  sign the wrong set is running.
- The Playwright suite stays green across both sessions. The
  scaffolding does not touch `tests/`, `renderer/`, or `schemas/`,
  so a red suite here would indicate an unrelated regression that
  needs investigation before the session closes.

End of spec.
