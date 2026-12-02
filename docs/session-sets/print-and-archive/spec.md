# Print And Archive Spec

> **Purpose:** Harden the renderer's existing `@media print` block,
> add an explicit "Print / Save as PDF" topbar control, and embed
> honest provenance in the rendered footer using a deterministic
> JSON checksum (Web Crypto SHA-256). Add an optional "Export for
> archive" two-step flow as the only metadata-mutating archival
> path.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/print-and-archive/`
> **Prerequisite:** `repo-rework` session set complete
> (`docs/session-sets/repo-rework/change-log.md` exists). Strategic
> source-of-truth: `docs/planning/rework-proposal.md` §5f. The
> design stub for the future PDF/A-2b companion CLI was seeded by
> `repo-rework` Session 3 at
> `docs/planning/pdf-archival-upgrade.md`; this set references it.
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set as session set
> 4 of the seven-set rework sequence in `rework-proposal.md` §6,
> scaffolded by `set-scaffolding`. Per the named scope of the
> "Manual Review For Visual And Trust-Sensitive Output Changes"
> Principle in `docs/planning/project-guidance.md`, this set carries
> a mandatory human-review checkpoint.

---

## Project Overview

The renderer already carries a `@media print` block in
`renderer/index.html` but no explicit print action and no rendered-
footer provenance. The user's chosen direction (per
`rework-proposal.md` §5f) is **browser print → PDF first, harden to
PDF/A later**: this set ships the browser-print path with a
deterministic state checksum in the rendered footer, plus a
documented upgrade path to true PDF/A-2b in a future companion CLI.

A key reviewer-driven correction (Gemini and GPT independently)
shaped this set: per-print *metadata mutation* is a claim the
browser cannot verify — the user can cancel the print dialog at
will, so stamping `lastPrintedAt` on print *request* would be a
false claim. Provenance therefore lives in the **rendered footer**
on every printed page, and the *only* path that mutates metadata
is the explicit two-step "Export for archive" flow that the user
opts into.

The deterministic-JSON checksum pattern (`deterministicStringify`
+ Web Crypto SHA-256) is shared design that the future PDF/A
companion CLI will reuse so checksums match across tools. This
set ships the renderer half; the CLI is deferred per the design
stub.

No schema changes in this set beyond the optional `archivedAt`
metadata field that the Export-for-archive flow stamps. No new
field types. No validation rule changes.

---

## Feature 1: Print stylesheet hardening + "Print / Save as PDF" button + rendered-footer provenance

### Scope

- Audit and harden the existing `@media print` block in
  `renderer/index.html`:
  - One-page-per-section by default (`page-break-before:
    always` on section starts, or equivalent).
  - Section headers repeat on page breaks (`thead`-style
    behavior for non-table sections via CSS where supported;
    otherwise document the known limitation).
  - Navigation pane and topbar hidden in print.
  - Field labels stay paired with their values across page
    breaks (`break-inside: avoid` on the label-value group).
- New topbar control: **"Print / Save as PDF"** button, sited
  beside the existing Save action. The button calls
  `window.print()`. No metadata mutation on click.
- Rendered footer (driven by the print stylesheet):
  - Form's `formTitle` and `submittedBy` (if set).
  - Timestamp of *when this rendering was produced*, in UTC.
    Not a "PDF saved at" claim — the renderer cannot know
    whether the user actually saved.
  - A **state checksum**: SHA-256 (via Web Crypto
    `crypto.subtle.digest`) of a deterministic JSON
    serialization of the in-memory form state. Determinism is
    achieved by sorting object keys alphabetically before
    `JSON.stringify` and normalizing whitespace.
  - Footer format (matching the proposal's example):
    `Form: <formTitle> | Renderer state checksum sha256:<hex
    prefix>… | Rendered <YYYY-MM-DD HH:mm UTC>`.
- New helper, `deterministicStringify(obj)`:
  - Pure function in the renderer's testable layer.
  - Sorts object keys alphabetically at every level
    (recursive).
  - Normalizes whitespace (no trailing whitespace,
    consistent separator usage).
  - Shared by the rendered footer and (eventually) the
    future PDF/A companion CLI per the design stub at
    `docs/planning/pdf-archival-upgrade.md`.

### Standards

- `deterministicStringify` is a pure function — no DOM
  references, no side effects — so it can be strict-unit-
  tested without DOM setup, per the Testing Conventions in
  `docs/planning/project-guidance.md`.
- The state checksum computation is also a pure function over
  the in-memory state object. The Web Crypto `digest` call is
  the only async boundary; isolate it from the stringify
  logic.
- The "Print / Save as PDF" button uses native `<button>` with
  an associated label and a visible focus ring (per the
  Accessibility baseline). No custom widget.
- The print stylesheet's brand-color combinations clear WCAG
  2.1 AA contrast against the printed background. (Set 3
  `a11y-hardening` adds the automated assertion for this; this
  set ensures the print stylesheet is one of the surfaces
  that assertion covers.)
- A11y interaction: the rendered footer's checksum text is
  selectable so archivists can copy the checksum without
  capturing the surrounding chrome.

---

## Feature 2: Optional "Export for archive" two-step flow + manual-review checkpoint

### Scope

- Add a second topbar control: **"Export for archive"**. Lower-
  priority placement (right-aligned, after the primary Save
  controls), with a clear distinction from the routine
  "Print / Save as PDF" action.
- Clicking opens a confirmation dialog that explains both
  steps:
  1. Save the `.form.json` with an `archivedAt` metadata
     field (ISO 8601 UTC timestamp set at click time).
  2. Immediately invoke `window.print()` so the user can
     produce the PDF half of the archival pair.
- This is the **only** flow in the renderer that mutates
  metadata as a side effect of printing. Plain "Print / Save
  as PDF" does not touch metadata. Plain "Save" does not
  invoke print.
- Schema additions:
  - Optional top-level `archivedAt` metadata field on the
    `.form.json` shape. ISO 8601 UTC string. Absent by
    default.
- Reference `docs/planning/pdf-archival-upgrade.md` from the
  README and from inline JSDoc above `deterministicStringify`
  so future readers see the upgrade path.
- **Mandatory manual-review checkpoint** (per the principle):
  - A human opens a filled sample form in a browser.
  - Issues the "Print / Save as PDF" action and visually
    confirms: section headers repeat correctly across pages,
    no navigation chrome leaks, field labels stay with their
    values, footer renders with the timestamp and checksum
    in the documented format.
  - Issues the "Export for archive" action and confirms the
    explanatory dialog reads clearly, the saved `.form.json`
    contains `archivedAt`, and the printed output is
    indistinguishable from a routine print except for the
    metadata-stamped JSON.
  - The human's go/no-go is recorded in the session-2
    activity log alongside any qualitative comments.

### Standards

- Schema additions follow the existing camelCase convention
  (`archivedAt`). The schema's `README.md` documents the
  field, including the explicit note that it is mutated only
  by the Export-for-archive flow.
- The Export-for-archive dialog uses the existing dialog
  pattern (native or accessible custom), not a `confirm()`
  alert — per the UI Philosophy preference for native
  elements with full ARIA support.
- Manual review is a rule, not a checklist artifact. No JSON
  file generated, no editor URL. The orchestrator logs the
  go/no-go and any qualitative comments directly in the
  activity log via `log.log_step()`. (Per the Manual Review
  principle in `docs/planning/project-guidance.md`.)
- The Playwright suite is *not* used as a substitute for the
  manual review. Automated tests assert structural pieces
  (button exists, dialog opens, `archivedAt` lands in the
  saved JSON, footer markup is present); the human assesses
  whether the result reads as professional and trustworthy.

---

## Session Plan

### Session 1 of 2: Print stylesheet hardening + Print/Save as PDF + rendered-footer provenance

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md` §5f** and confirm
   the scope below matches it. If anything diverges, the proposal
   wins and the spec is corrected (per
   `set-scaffolding/spec.md` Maintenance Rules).
2. **Audit the existing `@media print` block** in
   `renderer/index.html`. Note current behavior in the activity
   log so the diff is informed.
3. **Harden the print stylesheet** for one-page-per-section
   default, header repetition, hidden navigation/topbar,
   label-value pair preservation across breaks.
4. **Implement `deterministicStringify(obj)`** as a pure
   function in the testable layer of `renderer/index.html`.
5. **Implement the state-checksum function** that wraps
   `deterministicStringify` with a Web Crypto `crypto.subtle
   .digest('SHA-256', …)` call.
6. **Render the provenance footer** using the documented
   format. The footer appears in `@media print` only (not on
   the screen).
7. **Add the "Print / Save as PDF" topbar button** beside Save.
   Wire it to `window.print()`. No metadata mutation.
8. **Strict unit tests** for `deterministicStringify` and the
   checksum function. Route the test-skeleton draft via
   `route(task_type="test-generation")`; the orchestrator
   reviews and integrates.
9. **Playwright structural assertions:** Print button exists
   and is keyboard-operable; the rendered-footer markup
   appears under print-mode emulation. The visual quality
   assessment is the manual-review checkpoint in session 2.
10. **Playwright run.** Full suite green.
11. **Cross-provider session verification** via
    `route(task_type="session-verification")`. Include the
    renderer diff (stylesheet + new helpers + button), the
    §5f extract, and the design stub at
    `docs/planning/pdf-archival-upgrade.md` so the verifier
    can confirm `deterministicStringify` matches the stub's
    described pattern.
12. **Commit + push + notify.** Message: "Session 1 of 2
    (print-and-archive): print hardening + Print/Save as PDF
    + rendered-footer provenance".

**Creates:**
`docs/session-sets/print-and-archive/session-reviews/session-001.md`.
**Touches:** `renderer/index.html`, possibly
`tests/print-and-archive.spec.js` (or split per orchestrator
judgment).
**Ends with:** Print stylesheet hardened. Print/Save as PDF
button live. Rendered footer carries the deterministic state
checksum and rendering timestamp on every printed page.
Playwright green. Verification VERIFIED.
**Progress keys:** `session-1/proposal-reread`,
`session-1/print-audit`, `session-1/print-hardening`,
`session-1/deterministic-stringify`,
`session-1/state-checksum`, `session-1/footer-render`,
`session-1/print-button`, `session-1/unit-tests`,
`session-1/playwright-structural`, `session-1/playwright`,
`session-1/verification`, `session-1/commit-push-notify`.

---

### Session 2 of 2: Export-for-archive flow + manual-review checkpoint + set close

**Steps:**

1. **Re-read `rework-proposal.md` §5f** one more time and
   reconcile any drift introduced in session 1.
2. **Schema addition: `archivedAt` metadata field** on the
   `.form.json` top-level shape. Update `schemas/form-schema.json`
   and `schemas/README.md`. Document that the field is mutated
   only by the Export-for-archive flow.
3. **Implement the "Export for archive" topbar control** with
   the explanatory two-step dialog. On confirm: write
   `archivedAt`, save the `.form.json`, then `window.print()`.
4. **Add inline JSDoc above `deterministicStringify`**
   referencing `docs/planning/pdf-archival-upgrade.md` so a
   future reader sees the shared-design intent.
5. **Mention `pdf-archival-upgrade.md` in `README.md`** under
   the contributor or "what's deferred" section as the
   recorded path to PDF/A-2b. Route the README delta via
   `route(task_type="summarization", max_tier=1)`.
6. **Playwright structural assertions:** "Export for archive"
   button exists, dialog opens and closes correctly,
   confirmation triggers a save with `archivedAt` populated,
   then triggers print. The visual quality assessment is the
   manual-review checkpoint below.
7. **Playwright run.** Full suite green.
8. **Cross-provider session verification.** Include the
   renderer/schema diffs, the §5f extract, and the
   session-1 rendered-footer implementation so the verifier
   can confirm the two flows are distinguishable
   (Export-for-archive mutates metadata; Print/Save as PDF
   does not).
9. **Pre-validate any large fixture JSON in the orchestrator**
   (`json.load`) before sending it to the verifier, per the
   `Verifier Truncation` convention in
   `docs/planning/project-guidance.md`.
10. **Mandatory manual-review checkpoint.** The orchestrator:
    - Serves the renderer locally (`npx http-server renderer
      -p 8080 -c-1`).
    - Loads a filled sample form.
    - Asks the human to issue Print/Save as PDF and confirm
      print output (section headers, footer, no chrome leaks).
    - Asks the human to issue Export for archive and confirm
      dialog clarity, `archivedAt` presence in the saved
      JSON, and the printed output's professionalism.
    - Records the human's go/no-go and any qualitative
      comments in the activity log via `log.log_step()`.
    - If the human flags a defect, fix it and re-issue the
      checkpoint. Do not close the session until the human's
      go is recorded.
11. **Generate `change-log.md` for the `print-and-archive`
    set** via `route(task_type="summarization", max_tier=1)`.
    Last session of the set, so the change-log lands with
    this session's commit (per workflow Step 8).
12. **Commit + push + notify.** Message: "Session 2 of 2
    (print-and-archive): Export-for-archive flow +
    manual-review checkpoint + set close".
13. **Step 9 reorganization review** (post-notify) per the
    workflow. Likely candidates: the `deterministicStringify`
    pattern may justify a project-guidance Convention if it
    grows additional consumers; the review is mandatory
    either way.

**Creates:**
`docs/session-sets/print-and-archive/change-log.md`,
`docs/session-sets/print-and-archive/session-reviews/session-002.md`.
**Touches:** `renderer/index.html`, `schemas/form-schema.json`,
`schemas/README.md`, `README.md`,
`tests/print-and-archive.spec.js` (if used).
**Ends with:** Set `print-and-archive` marked complete with a
change-log. Print/Save as PDF and Export-for-archive flows
live and visually confirmed by the human. `archivedAt`
schema field documented. Playwright green. Reorganization
review complete.
**Progress keys:** `session-2/proposal-reread`,
`session-2/archived-at-schema`, `session-2/export-button`,
`session-2/export-dialog`, `session-2/jsdoc-cross-reference`,
`session-2/readme-deferred-note`,
`session-2/playwright-structural`, `session-2/playwright`,
`session-2/verification`, `session-2/json-prevalidate`,
`session-2/manual-review`, `session-2/change-log`,
`session-2/commit-push-notify`,
`session-2/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **The `rework-proposal.md` §5f is canonical.** When this spec
  and the proposal disagree about scope, the proposal wins and
  the spec is corrected. New questions go to a future proposal
  revision, not into the spec by stealth.
- **`archivedAt` is additive — no deletion, no rename of any
  existing schema field.** Existing samples and consumers must
  still load cleanly. No special verifier disclosure required
  on those grounds.
- **The metadata-mutation rule is load-bearing.** Plain "Print
  / Save as PDF" must never mutate metadata. Only the explicit
  "Export for archive" two-step opt-in writes `archivedAt`.
  This separation is the honesty contract for the rendered-
  footer provenance.
- **Manual review checkpoint is MANDATORY for this set** per
  the named scope of the `Manual Review For Visual And
  Trust-Sensitive Output Changes` Principle in
  `docs/planning/project-guidance.md`. The human's go is
  required before session 2 is marked complete. The orchestrator
  records the go/no-go and any qualitative comments in the
  activity log; there is no JSON checklist artifact.
- **`deterministicStringify` is shared design.** It must match
  the pattern described in `docs/planning/pdf-archival-upgrade.md`
  so the future PDF/A-2b companion CLI can produce matching
  checksums. If a behavior change becomes necessary, update
  the design stub in the same session.
- **Playwright pass-condition for the set:** the full
  `npx playwright test` suite is green at the end of every
  session. Structural print-flow assertions (buttons exist,
  footer markup renders, Export-for-archive saves and prints)
  are hard failures; visual judgment is reserved for the
  manual-review checkpoint.
- **Route narrative prose via `route(task_type="summarization",
  max_tier=1)`** per the existing Workflow Expectations
  convention — applies to the README delta and change-log
  generation. Spec authoring itself is not routed; this set
  authors none.

End of spec.
