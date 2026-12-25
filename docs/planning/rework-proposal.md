# Rework Proposal: `html-json-form-app` → Generic Forms Solution

> **Status:** v2 — revised after GPT 5.4 Xhigh and Gemini 2.5 Pro
> review. See §12 (Changelog) for what changed. Ready for execution.
> **Created:** 2026-05-18
> **Author:** Claude (Opus 4.7), drafted in plan mode, approved by
> the human, revised after cross-provider review.
> **Purpose:** Capture the proposed strategic redirect from a
> three-part deliverable (schema + renderer + Access extractor) with
> heavy UAT-checklist orchestration on top, to a focused single-product
> deliverable (form renderer that captures structured data) with the
> AI-led workflow retained but stripped of UAT concerns. The reviewer
> questions in section 10 are the intended focus of the external
> review.

---

## 1. Context

The repo started as a three-part deliverable: a JSON form schema, an
HTML form renderer, and a .NET CLI that extracted forms from Microsoft
Access databases. The AI-led workflow that drives development also
grew UAT-checklist orchestration on top — task types, session-set
templates, and end-of-set human-review handoffs.

Two things have changed since:

1. **UAT lives elsewhere.** Two sibling repos already cover it cleanly:
   - `uat-checklist-editor` — zero-install HTML app that humans use to
     execute checklists and record results inline (hosted at
     `https://darndestdabbler.github.io/uat-checklist-editor/`).
   - `dabbler-uat-dsl` — C# / ANTLR compiler that turns a UAT DSL into
     Playwright C# tests (the "W0" stage of an automated pipeline).
   Neither references `html-json-form-app`; the UAT artifacts in this
   repo are about UAT-ing *this app*, not providing UAT capability to
   others.
2. **Access extraction is moot.** The user is committing to a fully
   AI-led process. Any external system that needs to feed this
   renderer can be asked to emit `.form.json` directly; the .NET
   extractor / discovery scaffolds carry no shipped behavior worth
   preserving.

Goal: refocus this repo on a single, clear product — a static HTML
application that **renders forms and captures structured data**, with
seven specific concerns: (a) form controls including repeating
sections, (b) validation, (c) CSV import (likely deferred — see §5c),
(d) identity confirmation, (e) branding, (f) PDF/A export, and (g)
accessibility compliance.

The AI-led session-set workflow stays. The cross-provider verification
router stays. Both are useful regardless of UAT.

---

## 2. End-state at a glance

| Concern | Today | After rework |
|---|---|---|
| Renderer (`renderer/index.html`) | Single file, ~3,061 lines, generic form rendering with conditional logic, repeating sections, branding, validation, print stylesheet. | Same architecture; extended with batch-validation surface, access-code gate, sanitized AI-authored HTML, hardened print-to-PDF with rendered-footer provenance, and automated a11y testing. |
| Schema (`schemas/form-schema.json`) | ~1,091 lines, UAT-clean. | Adds optional `accessCode` gate (renamed from "accessControl" per reviewer feedback), optional `questionHtml` on fields, and new `html-block` field type for AI-flexible question presentation. PDF provenance moves into the rendered footer, not metadata. |
| .NET projects (`src/AccessFormJson.*`) | Three scaffold projects, Discovery has pre-existing build failures. | **Removed.** |
| Solution file (`access-form-json.sln`) | Present. | **Removed.** |
| Tests (`tests/*.spec.js`) | 4 Playwright specs, ~409 lines. | Same Playwright shape, expanded; plus axe-core a11y assertions and *region-level* focus/tab-order assertions. |
| AI router (`ai-router/`) | Includes `uat-plan-generation`, `uat-coverage-review` task types and auto-verify entries. | Same router; UAT task types removed. |
| Workflow doc (`docs/ai-led-session-workflow.md`) | ~1,112 lines including "When UAT Is Required" and "E2E Coverage Before UAT" sections. | UAT-specific sections removed; E2E-discipline content rewritten as plain testing discipline ("E2E before close"). A slim **manual-review rule** for visual / trust-sensitive output changes is retained as a principle. |
| Session sets | Includes `renderer-uat`, `renderer-uat-coverage` (in-progress), `access-extractor`. | **All three removed.** Removal is recorded in a one-page `docs/session-sets/_superseded.md` manifest (commit hash + reason per set); folders themselves are hard-deleted. |
| Orchestrator instruction files | `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` — reference UAT rules. | Same three files; UAT references stripped. |
| README + form-author guide | README sells the three-part architecture (schema + renderer + Access extractor). No author-facing guide. | README rewritten for the one-part architecture. New `docs/form-author-guide.md` carries field-attachment naming conventions and pointers to external services (DocuSign, online notary) for needs the renderer deliberately does not handle. |

---

## 3. What gets removed

User has explicitly authorized hard deletion (overriding the
workflow's "never delete only move" guidance for these specific
items). Per GPT review, the deletion is paired with a lightweight
manifest so traceability does not depend on commit-archaeology
alone. Deletions called out individually so the executing session
can disclose them in its verification prompt.

### 3.0 Mandatory prelude — close the in-progress session set

Before any file removal, set 1's first action is to close the
in-progress `renderer-uat-coverage` session set. This is required
because `find_active_session_set()` will otherwise auto-resume that
set on the next `Start the next session` invocation, pulling the
orchestrator back into superseded work. Specifically:

- Mark `docs/session-sets/renderer-uat-coverage/session-state.json`
  as `lifecycleState: superseded`, `status: complete`,
  `completedAt: <ISO 8601 now>`, `verificationVerdict:
  superseded-by-rework`.
- Generate a one-paragraph
  `docs/session-sets/renderer-uat-coverage/change-log.md` that
  states "Set superseded by `repo-rework` on 2026-05-18 per
  `docs/planning/rework-proposal.md`. Stopped at session 3 of 13."
  This satisfies the workflow's "change-log on close" expectation
  even though the set ends short of its plan.
- Apply the same pair of edits to `renderer-uat` if its
  `session-state.json` is not already in `complete` state (it
  should be — confirm).
- Apply the same to `access-extractor` if it has a session-state
  file.
- Commit this prelude as its own commit ("Close superseded session
  sets ahead of repo-rework") before the deletion commit. Two
  commits, two reasons; clean git log.

### 3.1 Repo-wide stale-reference sweep

Per GPT review, the original "critical files" list missed several
durable entry points. Set 1 includes a `grep` sweep for these
strings, with each match reviewed and either edited or recorded as
intentional:

- `access-form-json`, `AccessFormJson`, `Access form`, `Access
  Form Extractor`, `extractor`
- `uat-`, `UAT`, `checklist`, `human-uat`
- `dotnet build`, `dotnet test`, `.sln`, `.csproj`
- `renderer-uat`, `renderer-uat-coverage`, `access-extractor`
- Mentions in `docs/planning/project-status.md`, surviving
  `docs/session-sets/*/spec.md` files (e.g.
  `form-schema-renderer/spec.md`, `documentation/spec.md`,
  `solution-setup/spec.md`), and any README files inside subfolders.

The sweep result lives in the set 1 verification prompt as a
"sweep evidence" section so the verifier can confirm coverage.

### 3a. Code and solution

- `src/AccessFormJson.Contracts/` (entire folder)
- `src/AccessFormJson.Extractor/` (entire folder)
- `src/AccessFormJson.Discovery/` (entire folder)
- `src/` (parent folder, after the above)
- `access-form-json.sln`
- `dotnet build` / `dotnet test` references in CLAUDE.md, AGENTS.md,
  GEMINI.md, the workflow doc, and the README

### 3b. UAT artifacts (hard-deleted, recorded in manifest)

After the 3.0 prelude has closed each set with a change-log and
the closing commit has landed, the following folders are
hard-deleted. The new `docs/session-sets/_superseded.md` manifest
records what was removed.

- `docs/session-sets/renderer-uat/` (entire folder, including the
  checklist JSON and all session reviews)
- `docs/session-sets/renderer-uat-coverage/` (entire folder — this
  was the in-progress set at conversation start; superseded)
- `docs/session-sets/access-extractor/` (entire folder)

The `_superseded.md` manifest format (one block per removed set):

```markdown
## `renderer-uat`

- **Removed:** 2026-05-18 in commit `<sha>` (set 1 of `repo-rework`).
- **Reason:** Superseded by `docs/planning/rework-proposal.md`. UAT
  responsibility moves to `uat-checklist-editor` and `dabbler-uat-dsl`
  sibling repos; this repo no longer renders UAT checklists.
- **Last in-tree commit before removal:** `<sha>`. Restore with
  `git checkout <sha> -- docs/session-sets/renderer-uat/` if needed.
- **Final state:** session-set complete (`change-log.md` present).
```

### 3c. Router config (`ai-router/router-config.yaml`)

Delete these entries:

- `routing.task_type_overrides.uat-plan-generation` (line 226)
- `routing.task_type_overrides.uat-coverage-review` (line 227)
- `delegation.always_route_task_types: uat-plan-generation` (line 239)
- `delegation.always_route_task_types: uat-coverage-review` (line 240)
- `task_type_params.uat-plan-generation` block (lines 310–313)
- `task_type_params.uat-coverage-review` block (lines 314–317)
- `complexity.task_type_scores.uat-plan-generation` (line 363)
- `complexity.task_type_scores.uat-coverage-review` (line 364)
- `verification.auto_verify_task_types: uat-plan-generation` (line 477)
- `verification.auto_verify_task_types: uat-coverage-review` (line 478)

### 3d. Workflow document (`docs/ai-led-session-workflow.md`)

- Section "UAT Checklist Rule" (lines ~332–348)
- Section "When UAT Is Required" (lines ~350–375)
- Section "E2E Coverage Before UAT" (lines ~376–402)
- All references to UAT checklists, the checklist editor URL, and
  `uat-coverage-review` in the per-step procedure
- Rule 9 ("Treat pending human UAT as blocking"), Rule 10 ("One UAT
  checklist per session set"), Rule 11 ("E2E coverage before UAT
  handoff") in the authoritative rules list — collapse the remaining
  rules to a contiguous list

### 3e. Project guidance (`docs/planning/project-guidance.md`)

**Removed:**

- Principles → "Human UAT Philosophy" section (entire)
- Conventions → "Human UAT And Checklist Editor" section (entire)
- Surviving testing-hierarchy and accessibility content stays —
  it predates UAT.

**Added** (per GPT review — removing UAT-checklist machinery is
not the same as removing the human-judgment guardrail):

- New Principle, **Manual Review For Visual And Trust-Sensitive
  Output Changes**. One paragraph: "Automated tests catch
  correctness. Human review catches what automation cannot score —
  visual coherence, brand identity adherence, the rendered shape
  of AI-authored question HTML, the print output's professionalism,
  and the trust signals an unlock screen sends. Any session set
  that changes print output, brand colors / typography / footer,
  the HTML sanitizer's allowlist, or the access-code unlock flow
  must include a manual-review checkpoint where the human opens
  the affected screen in a browser and confirms it is acceptable
  before the session is marked complete. This is a rule, not a
  checklist artifact — no JSON files generated, no editor URL
  involved." This rule applies to sets 4 (print-and-archive), 5
  (access-code-gate), 6 (sanitized-html), and 7
  (controls-and-branding-polish).

### 3f. Lessons learned (`docs/planning/lessons-learned.md`)

The workflow says "never delete only move." Here we *do* move:
collect every UAT-specific lesson into one
`docs/planning/lessons-learned-archive.md` file so the historical
record survives without polluting the active lessons file.

Lessons that move to archive:
- "UAT Checklist Files Must Match The Editor Contract"
- "Pending Human UAT Must Be Called Out Explicitly"
- "Human UAT Must Not Be The First Discovery Point For Broken Controls"
- "UAT Checklists Must Include Explicit Test Data And Search Terms"
- "Every UAT Checklist Item Must Be Pre-Tested In Playwright Before
  The Human Runs The Checklist"
- "Verifier Truncation Blinds The Verifier To Defects Inside Large
  Included Files" — this one came from a UAT-checklist session but
  the lesson generalizes; **keep in active lessons** with the UAT
  example rewritten as "large generated JSON".

Lessons that stay active (they aren't UAT-specific):
- All Router-design lessons
- "Send Related Files To The Cross-Provider Verifier" (already
  promoted to project-guidance)
- "`route(task_type=documentation)` Wraps Content In A Code-Doc
  Template"
- "Heuristics That Earn Their Keep"
- "Verifier Selection Is Rule-Based, Not Map-Based"
- "Gemini 2.5 Pro Rejects `thinking_budget: 0`"
- "Do Not Treat Direct Route Navigation As Proof That UI Navigation
  Works" (stays — it's a Playwright lesson, not a UAT lesson)
- "Styling Issues Need Automated Checks" (stays — same reason)
- "Spacing And Theme Safety Should Be Centralized Early" (stays)

### 3g. Orchestrator instruction files

- Strip UAT bullets and pointers from `CLAUDE.md`, `AGENTS.md`,
  `GEMINI.md`. Keep the API-key export snippet, the router import
  snippet, and the pointer to the (now slimmer) workflow doc.

---

## 4. What stays as-is

- `renderer/index.html` core architecture (single file, no build step)
- `schemas/form-schema.json` shape and naming conventions
- `renderer/samples/*.form.json` (the four samples — useful smoke
  test corpus)
- `ai-router/` Python code (only the YAML config is edited)
- `tests/` Playwright fixtures and `playwright.config.js`
- `docs/ai-led-session-workflow.md` end-of-session verification,
  delegation discipline, and Step 7 disagreement-resolution
  procedure (all UAT-independent and worth keeping)
- The cross-provider verification design (rule-based verifier
  selection, preferred pairings, metrics log)

---

## 5. What gets added — per focus area

### 5a. Form controls + repeating sections (already strong)

Current support: `text`, `textarea`, `number`, `date`, `time`,
`datetime`, `checkbox`, `checkbox-group`, `radio`, `dropdown`,
`email`, `phone`, `currency`, `label`. Standard, repeating, and
tabbed section types. Conditional visibility (`visibleWhen`).

**Gaps to close.** Now split across two session sets (set 6 for
sanitized HTML, set 7 for everything else) per GPT review — the
HTML sanitizer's surface area justifies its own focused set. The
`file` and `signature` field types are **deferred indefinitely**
per the user's review-round decision: form authors are pointed at
external services (DocuSign for signatures; a naming-convention
for ad-hoc attachments) via `docs/form-author-guide.md`, which is
seeded in set 1.

- ~~`file` field type~~ — **deferred.** External attachment
  pattern documented in `docs/form-author-guide.md`: form author
  instructs the user to attach files alongside the saved
  `.form.json` using a naming convention like
  `<form-slug>-<fieldId>-<userInitials>.<ext>`. The renderer
  contains no upload UI. Form authors who need true in-form
  attachments should pick a different tool.
- ~~`signature` field type~~ — **deferred.** When signatures are
  required, point form authors at DocuSign, an online notary, or
  another established e-signature service. A drawn-line SVG
  inside a `.form.json` is signature theater, not a binding
  signature, and shipping it would invite that misuse.
- `richtext` field type (ships in set 7) — minimal contenteditable
  with bold / italic / list, output as sanitized HTML through
  the same sanitizer that gates `questionHtml` and `html-block`.
  Behind a schema flag to keep the default footprint clean.
- Repeating-section enhancements (ships in set 7):
  minimum/maximum rows enforced at the schema level, with an
  inline error rather than a silent cap.
- **AI-authored question presentation via raw HTML** (ships in
  set 6) — two complementary additions, both gated behind the
  same sanitizer:
  - Optional `questionHtml` property on any field. When present, it
    replaces the standard `fieldLabel` + `helpText` rendering for
    that field with sanitized inline HTML. The input control
    itself is unchanged (still typed `text`, `number`, `dropdown`,
    etc.) so data capture stays structured. The intent: an AI
    engine that prefilled the form can also tailor the *question
    framing* — embed a definition, link a citation, show an
    example with `<code>`, surface a small `<table>` of reference
    values, etc. `fieldLabel` remains required as a plain-text
    fallback for accessibility tools and for the validation
    summary listing.
  - New `html-block` field type — display-only, no value, no
    `fieldId` required for data capture (still required for nav
    targeting). Renders sanitized HTML between fields for
    transitional or instructional content larger than a label.
    Distinct from the existing `label` field type, which is
    plain text only.
  - **Sanitization is mandatory and non-negotiable.** AI engines
    will emit arbitrary HTML including `<script>`, event handler
    attributes (`onclick=`, `onerror=`), and `javascript:` URIs.
    Without sanitization this is self-served XSS. Inline DOMPurify
    (~22KB minified, single self-contained file, MIT-licensed) into
    `renderer/index.html` with an allowlist covering `p, br, ul,
    ol, li, strong, em, code, pre, a[href], span[class], div[class],
    table, thead, tbody, tr, th, td, blockquote, h3, h4, hr, img[src,
    alt, width, height]` — exact list to be tuned during
    implementation. Block everything else, including all `style`
    attributes (let CSS classes from the schema's design tokens do
    the styling). The renderer logs (but does not surface) every
    sanitization removal so an AI engine's flagrant emissions are
    visible to the developer during testing.
  - **DOM injection uses `DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true })`** rather than assigning to
    `innerHTML` (per Gemini review). The returned fragment is
    appended via `appendChild`, which closes the
    `mutation-XSS-via-template-parsing` class of bugs.
  - **DOMPurify update process.** Inlining freezes the library
    version, which is a CVE risk over time. Ship a
    `scripts/update-dompurify.ps1` (and `.sh` companion) that
    downloads a pinned release from the official repo, verifies
    its SHA-256, and re-inlines it into `index.html` between
    `<!-- BEGIN DOMPurify -->` / `<!-- END DOMPurify -->`
    sentinels. The README's contributor section names
    the script and the freshness expectation (re-run quarterly or
    on any DOMPurify security advisory). Set 6 ships both the
    initial inlining and the update script in the same commit so
    the maintenance pattern is established from day one.
  - Schema doc must call out the security model in one sentence:
    *the renderer trusts the schema author, not the schema-provided
    HTML.* A compromised schema source is out of scope; an AI engine
    emitting a `<script>` payload is not.

### 5b. Validation rules + **batch validation mode** (the high-value add)

The user's actual concern: a `.form.json` may arrive already
populated by an AI engine, and the human's job is to confirm
correctness. This is a different UX than "type a form from
scratch."

The renderer already has `revalidateAllFields()` (line ~2629 of
`index.html`) that walks all entries and accumulates errors into a
summary bar. The feature is therefore small:

- On every form load, run `revalidateAllFields()` and **show the
  summary prominently** when errors are present, even if the user
  hasn't touched the form yet. Today the summary updates on
  interaction; we want it to be a first-impression artifact.
- Add a non-modal **"Pre-fill issues"** panel that groups errors by
  section, links each issue to the offending field, and reports
  the count ("12 fields need review, 3 of which are required").
- Add a per-field `requiresHumanReview` flag in the schema (default
  false). When set, the renderer marks the field as "AI-suggested,
  please confirm" until the human edits or explicitly confirms it.
  This is the explicit "human-in-the-loop" affordance for prefilled
  data.
- Add a `confirmAllReviewed` button that confirms every flagged
  field at once, with a "are you sure?" guard.
- Extend the schema's `validation` block with a few currently
  missing operators that AI engines tend to violate: `notIn`,
  `oneOfFields`, `crossFieldEquals`. Each operator must be
  representable both in `.form.json` (for the schema) and in the
  renderer's `validateField()` function.
- **`requiresHumanReview` lifecycle on save** (per Gemini review):
  on plain `Save` (draft), the flags are preserved so the next
  open can continue the review. On `Save & Mark Submitted`, the
  flags are purged from the saved JSON, because submission *is*
  the human certification. The form's `status: submitted`
  transition is the contract for "data is human-certified" — a
  downstream consumer can rely on a submitted form having no
  leftover review flags. Set 2's verification prompt includes a
  test that loads a freshly-submitted form and asserts the
  prefill-issues panel is empty even when the original prefill
  had flags.

### 5c. CSV upload — **flag as probably not needed**

User said: "if external systems have AI capability, they should be
able to create a solution that exports to the required JSON." Agreed
— the value of CSV is questionable once batch validation (5b) makes
prefilled-JSON the supported import path.

**Recommendation: defer indefinitely. Document the design but do
not build it now.** If reconsidered later:

- Use an EAV (Entity-Attribute-Value) flat shape:
  `GroupName, SequenceID, FieldName, FieldValue`. GroupName names
  the section (or `""` for top-level). SequenceID is row index
  inside a repeating section (or `""` for non-repeating). FieldName
  maps to the schema's `fieldId`. FieldValue carries the literal.
- Renderer maps EAV → in-memory form state, then runs the same
  prefilled-form validation pass from 5b. Same UI, same controls.

### 5d. Access-code gate — per-recipient unlock URL

**Renamed from "Identity confirmation" per GPT review.** The
original framing overclaimed: a browser-side token check cannot
*confirm identity*, it can only *gate access*. Renaming to
"access-code gate" makes the proposition honest.

User's description: form author generates a user-specific GUID,
emails it to the user; the user pastes/clicks-with it; the renderer
confirms before unlocking. TOTP-like in spirit, not in algorithm.

**Recommendation: single-GUID shared-secret model, hashed in the
schema.**

- Schema gains an optional `accessCode` block:
  ```json
  "accessCode": {
    "hashAlgorithm": "SHA-256",
    "hash": "<hex of SHA-256(code)>",
    "unlockMessage": "Please enter the access code from the email.",
    "lockedSections": ["all"]
  }
  ```
- Code enters via URL param `?code=<guid>` (auto-unlock) or a
  paste-into-text-input flow (manual fallback).
- Renderer hashes the supplied code via Web Crypto
  (`crypto.subtle.digest`) and compares against `hash` with a
  constant-time comparison helper. On match: unlock; record only
  `accessCode.unlockedAt` in saved metadata (timestamp only — no
  token-fingerprint, no audit-correlation claim, since the prior
  draft's "auditor can confirm submitter held the same token"
  framing was overclaiming what client-side state can prove).
- **Explicit security boundary statement.** The schema doc must
  include this paragraph, verbatim, near the `accessCode` field
  definition:

  > This is an *access-code gate*, not an authentication
  > boundary. Because evaluation happens in the browser, the
  > entire `.form.json` payload (including any AI-prefilled data)
  > is downloaded to the user's machine before the gate is
  > checked — it is visible in the browser's developer-tools
  > Network panel regardless of whether the user knows the code.
  > Do not use this mechanism to protect highly sensitive PII,
  > and do not rely on it to attribute a submission to any
  > specific person. For either of those, a server-side
  > verification step is required and this single-file renderer
  > is the wrong tool.

- "Double-GUID" deferred. If a real second-factor need surfaces
  later, the natural shape is a per-session capability token issued
  by an external system — out of scope for a static single-file
  renderer.
- The `accessCode` schema change must be paired with a renderer
  manual-review checkpoint (per the new manual-review principle
  from §3e): a human opens an `accessCode`-gated form, fails
  unlock, succeeds unlock, and confirms the unlock UI reads as
  trustworthy and not as an authentication promise.

### 5e. Branding (already strong)

Current support: `logoUrl`, `logoAlt`, `appName`,
`instructionalText`, `colors.primary`, `colors.surface`,
`colors.onSurface`. Topbar-scoped.

**Small extensions** (folded into another session set, not its own):

- `colors.secondary` and `colors.danger` so error/required treatments
  can come from the brand palette.
- `footer.text` + `footer.html` (sanitized) for compliance footers.
- `favicon` for browser-tab branding when served as a static page.
- Document the contrast-validation expectation: any
  brand-supplied color combination must clear WCAG 2.1 AA against
  declared text colors. Renderer warns in the validation summary
  if a brand combination fails the contrast check.

### 5f. PDF/A export — print-stylesheet path first

User's answer: "Browser print → PDF first, harden to PDF/A later."

**Phase 1 (this rework):**

- Audit and harden the existing print stylesheet
  (`renderer/index.html` has a `@media print` block already). Goals:
  one-page-per-section by default; section headers repeat on page
  breaks; navigation pane and topbar hidden; field labels stay with
  their values across breaks. (Note: `file` and `signature` field
  types are deferred per §5a, so no inline-binary print concerns.)
- Add an explicit **"Print / Save as PDF"** button in the topbar
  beside Save. The button calls `window.print()`.
- **Provenance lives in the rendered footer, not metadata** (per
  GPT review — the browser cannot confirm that a print dialog
  produced a saved PDF; the user can cancel, and stamping
  `lastPrintedAt` on print *request* is a false claim). The
  print stylesheet renders a fixed footer on every printed page
  containing:
  - The form's `formTitle` and `submittedBy` (if set).
  - A timestamp of *when this rendering was produced* (not "when
    PDF was saved" — the renderer can't know the latter).
  - A **state checksum**, computed as the SHA-256 (via Web Crypto
    `crypto.subtle.digest`) of a *deterministic* JSON
    serialization of the in-memory form state. Determinism is
    achieved by sorting object keys alphabetically before
    `JSON.stringify` and normalizing whitespace; the renderer
    ships a small `deterministicStringify(obj)` helper used by
    both the footer and (eventually) the companion archival CLI
    so checksums match across tools.
  - The footer reads: `Form: Smith Onboarding | Renderer state
    checksum sha256:9a2f… | Rendered 2026-05-18 14:32 UTC`. An
    archivist with the saved PDF and the saved `.form.json` can
    recompute the checksum and confirm they match.
- **Optional explicit "Export for archive" flow.** A second
  button (lower-priority, still in this set) opens a dialog that
  (a) saves the `.form.json` with an `archivedAt` metadata field,
  (b) immediately invokes `window.print()`. This is the *only*
  flow that mutates metadata — the user has explicitly opted into
  the two-step archival pair. Plain Print does not touch
  metadata.
- Document the upgrade path to true PDF/A-2b in
  `docs/planning/pdf-archival-upgrade.md`: a small companion CLI
  (Python + `weasyprint` is the leading candidate) that takes a
  saved `.form.json` and produces PDF/A-2b using the same
  `deterministicStringify` checksum so footers match. Not built
  now; design documented so the decision is informed.
- Print-output changes trigger the new manual-review checkpoint
  from §3e — a human prints a filled sample form and confirms
  the footer, page breaks, and overall layout read as
  professional before set 4 is marked complete.

### 5g. Accessibility compliance — automated, not aspirational

Today: WCAG 2.1 AA is *stated* as the baseline in the project
guidance; nothing tests it.

**Phase 1 additions:**

- Add `@axe-core/playwright` to the dev dependencies and a
  `tests/a11y.spec.js` that runs axe-core against each sample form
  and asserts zero violations at impact level "serious" or
  "critical". Lower-severity violations are warnings.
- **Tab-order assertions, scoped to regions and workflows** (per
  GPT review — global schema-order equality would be brittle as
  navigation, repeating-row controls, and conditional surfaces
  enter the page). Two layers:
  - **Region-level**: inside a non-tabbed section, tabbing through
    the section's interactive controls visits them in declared
    `fieldId` order. Repeating-row controls (add/remove row) are
    asserted reachable from inside the row's last field, not as
    part of the section's primary sequence.
  - **Workflow-level**: a "first interaction" test confirms that
    on form load, the first focusable element after the topbar's
    Open / Save is the first field of the first visible section
    (or the access-code input if a gate is active). A "completed
    form" test confirms tabbing past the last field lands on the
    Save / Save & Mark Submitted controls.
  - Cross-section tab traversal is explicitly *not* asserted;
    section boundaries are navigation boundaries.
- Add a focus-visibility assertion: every interactive element has
  a visible focus indicator that meets 3:1 contrast against its
  background. Axe-core covers most of this; supplement with a
  small custom assertion where it doesn't.
- Add a print-stylesheet a11y check: when in print mode, all text
  is at least 9pt, and the brand-color combinations declared in
  the schema clear AA contrast.
- Document the WCAG 2.1 AA commitment in the README so the
  product positioning is explicit.

---

## 6. Sequencing — proposed session sets

Each session set follows the existing AI-led workflow (cross-provider
verification, activity log, change-log on close). Numbering is
provisional; sets can be parallelized only if the human is willing
to merge across them.

| Order | Session set name | Scope | Approx sessions |
|---|---|---|---|
| 1 | `repo-rework` | All of §3 — close-superseded prelude (3.0), stale-reference sweep (3.1), deletions + `_superseded.md` manifest, router/workflow doc updates, README rewrite, orchestrator-file updates, seed `docs/form-author-guide.md` with attachment naming conventions and external-signing pointers (DocuSign / online notary). Pure cleanup; no renderer behavior changes. Ends with green Playwright suite and a working router minus UAT. | 3 |
| 2 | `batch-validation` | §5b — prefilled-load validation surface, `requiresHumanReview` flag (with purge-on-submit), new validation operators, new validation summary UI. Highest-value feature. | 3 |
| 3 | `a11y-hardening` | §5g — axe-core integration, region-level + workflow-level focus/tab-order assertions, print-mode a11y, doc updates. | 2 |
| 4 | `print-and-archive` | §5f — print stylesheet hardening, "Print / Save as PDF" button, **rendered-footer provenance** with deterministic JSON checksum (Web Crypto), optional "Export for archive" button, archival upgrade doc. Includes manual-review checkpoint. | 2 |
| 5 | `access-code-gate` | §5d — `accessCode` schema block, browser-side hashing via Web Crypto, URL-param and paste flows, explicit security-boundary statement in schema doc, manual-review checkpoint. (Renamed from `identity-confirmation`.) | 2 |
| 6 | `sanitized-html` | §5a html slice — `questionHtml` per-field property, new `html-block` field type, inlined DOMPurify with `RETURN_DOM_FRAGMENT`, `scripts/update-dompurify.ps1` + `.sh`, allowlist tuning, manual-review checkpoint. | 2 |
| 7 | `controls-and-branding-polish` | §5a remainder (`richtext`, repeating min/max) + §5e (branding extensions: secondary/danger colors, footer, favicon, contrast warning). Manual-review checkpoint for branding changes. | 3 |
| (deferred) | `binary-controls` | `file` and `signature` field types. Deferred indefinitely per user direction. The `docs/form-author-guide.md` (seeded in set 1) carries the alternative pattern: external services for signing, naming-convention for file attachments. Revisit only if a real consumer requires inline binary capture. | — |
| (deferred) | `csv-eav-import` | §5c — only if batch validation does not satisfy the prefill need. | 2 |

Total estimated commitment (sets 1–7): ~17 sessions. Slightly
larger than the v1 plan because (a) set 1 grew to include the
close-superseded prelude, sweep, and form-author guide; (b) sets 6
and 7 are now split; (c) `binary-controls` is deferred, not in
scope. Set ordering is unchanged from v1 except for the inserted
`sanitized-html` set.

---

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Deleting in-progress `renderer-uat-coverage` work without preservation. | The §3.0 prelude closes the set with its own change-log first. The §3.1 manifest (`_superseded.md`) records the pre-deletion commit hash and a one-line reason per removed set. Anyone who needs the deleted material can `git checkout <sha> -- <path>`. |
| Workflow auto-resumes the wrong session set after rework. | The §3.0 prelude flips `session-state.json` to `lifecycleState: superseded` *before* the next `Start the next session` could fire. `find_active_session_set()` skips superseded sets. |
| Workflow verifier dings the cleanup session for violating "never delete only move." | The cleanup session's verification prompt explicitly cites the user's authorization for hard deletion, the §3.0 prelude that preserved each set's close-out, and the §3.1 manifest that retains traceability. Disagreement, if it surfaces, runs through Step 7 (a)/(b) — the user has already chosen (a). |
| Stale-reference sweep misses an entry point. | Set 1 includes the explicit grep list from §3.1 in its verification prompt as a "sweep evidence" section. The verifier is asked to flag any other stale references it spots. |
| `Verifier Truncation` lesson previously applied to large UAT checklist JSON. Removing UAT doesn't make the lesson irrelevant. | Rewrite the lesson title and example to be about any large included JSON (sample forms, schema files), not about checklists. Keep in active lessons. |
| Print-to-PDF is not true PDF/A. | Acknowledged in 5f; the rendered-footer state checksum (computed via the same `deterministicStringify` the future companion CLI will use) gives an upgrade path that doesn't change browser behavior when the CLI ships. |
| Per-print metadata mutation is a lie the browser cannot back up. | Removed in v2. Provenance now lives in the rendered footer (always honest about what the renderer can know). The optional "Export for archive" flow is the only metadata-mutating path, and it is an explicit two-step opt-in. |
| Hashed-code "access-code gate" is misread as authentication. | Renamed from "Identity confirmation" in v2 to make the limitation explicit. The schema doc carries a verbatim security-boundary statement (§5d) including the Network-tab visibility warning. The new manual-review checkpoint forces a human to confirm the unlock UI does not over-promise. |
| `requiresHumanReview` flag is preserved across submissions and pollutes downstream consumers. | Fixed in v2: flag is purged on `Save & Mark Submitted` (form's `status: submitted` transition is the certification contract). Preserved only on plain `Save` (drafts). |
| `requiresHumanReview` field becomes a parking lot for low-quality AI prefills. | Renderer surfaces a global "N fields still need review" badge that blocks `Save & Mark Submitted` until all flagged fields are confirmed or edited. Plain Save remains available for drafts. |
| Inlined DOMPurify ages and accumulates CVEs. | `scripts/update-dompurify.ps1` + `.sh` re-inline a pinned, SHA-verified release between sentinel comments. README contributor section names the script and quarterly cadence. |
| Manual-review checkpoint becomes a vestigial ritual after a few sessions. | The principle is scoped narrowly (print output, branding, sanitizer allowlist, unlock UI) and explicitly *not* a JSON-checklist artifact — no editor, no inline results to neglect. If a set's manual review consistently surfaces no comments across multiple sessions, the next reorganization review (Step 9) is the right place to relax it. |

---

## 8. Verification — how to test end-to-end after each session set

Each session set ends with the existing cross-provider verification
step. In addition, the human can test the working state end-to-end
with:

- `npx playwright test` — full E2E suite, including axe-core after
  session set 3.
- `python -m ai_router.report --since <set-start-date>` — confirms
  router costs and verifier rejection rates stay flat across the
  rework (a spike means something broke).
- Manual open of `renderer/index.html` with each sample form, with
  particular attention to:
  - After set 2: open a deliberately-broken sample (any field set to
    a value that violates its validation rule) and confirm the
    prefill-issues panel appears immediately on load.
  - After set 4: print a filled form and confirm the PDF preview
    shows section headers repeating, no navigation chrome, and a
    timestamp footer.
  - After set 5: hit `renderer/index.html?form=samples/simple-contact.form.json&token=<guid>`
    against a schema with `accessControl.tokenHash` set, and
    confirm the unlock happens silently when the token matches.

The repo-rework set's pass condition is simpler: the Playwright
suite stays green, `dotnet build` no longer runs anywhere (because
`src/` and `.sln` are gone), and the workflow doc reads coherently
without UAT references.

---

## 9. Critical files this rework will touch

For the executing orchestrator's quick reference. Paths are
relative to the repo root.

**Deleted entirely:**
- `src/AccessFormJson.Contracts/`
- `src/AccessFormJson.Extractor/`
- `src/AccessFormJson.Discovery/`
- `access-form-json.sln`
- `docs/session-sets/renderer-uat/`
- `docs/session-sets/renderer-uat-coverage/`
- `docs/session-sets/access-extractor/`

**Edited:**
- `README.md` — full rewrite around the one-part architecture; new
  contributor section names `scripts/update-dompurify.*` and the
  quarterly DOMPurify refresh cadence.
- `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` — strip UAT + dotnet
  references; point at the slimmer workflow doc.
- `docs/ai-led-session-workflow.md` — remove UAT sections and rules
  9–11; renumber surviving rules.
- `docs/planning/project-guidance.md` — remove Human UAT
  Philosophy and Human UAT And Checklist Editor sections; **add**
  the new "Manual Review For Visual And Trust-Sensitive Output
  Changes" Principle (per §3e).
- `docs/planning/lessons-learned.md` — move UAT-specific lessons
  to `lessons-learned-archive.md` (new file).
- `docs/planning/project-status.md` — rewrite to match v2
  proposal (per §3.1 stale-reference sweep).
- `ai-router/router-config.yaml` — remove UAT entries listed in
  §3c above.
- `renderer/index.html` — extensions across sets 2–7 (new validation
  operators, prefill-issues panel, print button + rendered-footer
  provenance, access-code unlock flow, expanded branding, inlined
  DOMPurify with `RETURN_DOM_FRAGMENT` injection, `richtext`,
  `html-block`). `file` and `signature` field types deferred.
- `schemas/form-schema.json` — schema additions: per-field
  `questionHtml`, new `html-block` and `richtext` field types,
  `requiresHumanReview` (with purge-on-submit semantics),
  `accessCode` block, branding extensions. `file` and `signature`
  field types not added (deferred per §5a).
- `tests/` — new spec files (`a11y.spec.js`,
  `batch-validation.spec.js`, `print.spec.js`,
  `access-code.spec.js`, `sanitized-html.spec.js`, etc.).

**Created new:**
- `docs/session-sets/_superseded.md` — manifest of hard-deleted
  session sets with commit hashes and reasons (§3b).
- `docs/form-author-guide.md` — author-facing guide. Initially
  carries the file-attachment naming convention pattern and the
  pointer to external e-signature services. Grows as more
  author-facing decisions accumulate.
- `docs/planning/lessons-learned-archive.md` — UAT-specific
  lessons preserved out of the active file (§3f).
- `docs/planning/pdf-archival-upgrade.md` — design sketch for
  the future companion CLI (§5f).
- `scripts/update-dompurify.ps1` + `scripts/update-dompurify.sh` —
  pinned-release re-inliner.

---

## 10. Open questions for GPT and Gemini reviewers

These are the choices made in this proposal that benefit most from
a second opinion. If a reviewer disagrees, the response goes back
to the user via the workflow's Step 7 disagreement procedure.

1. **Is the AI-led session-set workflow worth keeping** when the
   product it builds is no longer a workflow-heavy thing? The
   alternative is a much lighter "single trunk, conventional
   commits, PRs reviewed by GPT/Gemini via the router" loop. The
   proposal keeps the existing workflow because the cross-provider
   verification and metrics discipline are independently valuable.
   Is this the right call?

2. **Should the renderer stay a single HTML file?** Adding axe-core
   (5g), pdf-lib (eventually), and an EAV importer (deferred) is
   straightforward with inlined library code, but it grows the
   single file. The alternative is a minimal build step (esbuild
   or a hand-rolled `cat` chain) that inlines libraries from
   `node_modules/`. The proposal keeps single-file because every
   dependency adoption gets explicit deliberation that way.

3. **Is "batch validation of prefilled forms" the right framing for
   §5b**, or should it be reframed as a first-class "AI-assisted
   form mode" (with conversation history, suggestion provenance,
   one-click reject-and-regenerate)? The proposal takes the small
   path; a reviewer who has seen AI-prefilled-form UX patterns may
   have a better answer.

4. **Is the hashed-shared-secret identity model too weak to be worth
   building?** A reviewer with security-engineering instincts may
   say either (a) "yes, drop it — the absence of auth is more
   honest than a weak auth implementation" or (b) "no, but
   strengthen with a one-time-use nonce". The proposal builds the
   weak version with explicit documentation; second opinions
   welcome.

5. **PDF/A deferral.** True PDF/A-2b matters for regulated archival
   use cases (healthcare, legal, government). A reviewer who knows
   those domains may say the deferred companion CLI is in fact the
   product, not the optional extension. The proposal treats it as
   optional based on the user's "print first, harden later"
   direction — but the framing should match the intended audience.

6. **The `requiresHumanReview` field**. Schema-side flag on a
   per-field basis, surfaced as an AI-suggested treatment in the
   UI. Reviewers may have a better term, or may suggest tracking
   this in a sibling `provenance` array rather than per-field, to
   keep the field schema clean. Open.

7. **Deleting vs. archiving the three superseded session sets.**
   The user has authorized hard deletion. A reviewer who has lived
   through repo cleanups may say git history is sufficient (agreed)
   or may prefer a `_archive/` subtree for a smoother
   visual-history experience. Open.

8. **Sanitizer choice for AI-emitted question HTML (§5a).** The
   proposal inlines DOMPurify with a hand-curated tag/attribute
   allowlist. Alternatives: (a) write a smaller bespoke sanitizer
   tuned to the exact allowlist (less dependency surface, more
   risk of getting subtle vectors wrong — `mglyph`, SVG event
   handlers, mutation-XSS); (b) defer rendering to a `<iframe
   sandbox>` (strong isolation, breaks form-level styling and
   tab order); (c) escape everything and let the AI engine emit
   markdown instead of HTML (simpler, less flexible). Is DOMPurify
   the right call, or does one of the alternatives fit better given
   the single-file, no-build-step constraint?

---

## 11. Next steps after plan approval

1. ~~Share this markdown with GPT and Gemini for feedback.~~ Done
   on 2026-05-18; see §12 Changelog for what changed in v2.
2. ~~Incorporate reviewer feedback; re-confirm the session-set
   ordering and scope with the user.~~ Done — v2 is the
   incorporation.
3. Create `docs/session-sets/repo-rework/spec.md` (session set 1)
   and start the first session via the standard workflow.

Optional: a second round of GPT / Gemini review on this v2 doc
before set 1 begins. The biggest deltas (manifest-archive,
access-code-gate rename, footer-based provenance, sanitized-html
split into its own set, manual-review principle, deferral of
file/signature field types) all warrant a fresh read.

---

## 12. Changelog

### v2 — 2026-05-18 (post-review revision)

Folded in feedback from GPT 5.4 Xhigh and Gemini 2.5 Pro. Material
changes:

- **§3.0 (new)** — explicit close-superseded-session-set prelude
  before any deletions, so `find_active_session_set()` doesn't
  auto-resume the wrong work. *Source: GPT.*
- **§3.1 (new)** — repo-wide stale-reference sweep with named
  grep terms, included as evidence in set 1's verification
  prompt. *Source: GPT.*
- **§3b** — hard-delete paired with a one-page
  `_superseded.md` manifest (user picked the "lightweight
  manifest" option). Folder copies are not retained. *Source:
  GPT, refined by user choice.*
- **§3e** — adds a new "Manual Review For Visual And
  Trust-Sensitive Output Changes" Principle to
  `project-guidance.md`. Removing UAT-checklist machinery is not
  the same as removing the human-judgment guardrail. *Source:
  GPT.*
- **§5a** — `file` and `signature` field types **deferred
  indefinitely**. Form-author guide (new doc) carries the
  attachment naming-convention pattern and points at DocuSign /
  online notary for signing. *Source: user choice during v2
  review.*
- **§5a (sanitizer)** — `DOMPurify.sanitize(html, {
  RETURN_DOM_FRAGMENT: true })` rather than `innerHTML`;
  `scripts/update-dompurify.*` for pinned-release maintenance.
  *Source: Gemini.*
- **§5b** — `requiresHumanReview` flags are purged on `Save &
  Mark Submitted` (preserved on plain Save). *Source: Gemini.*
- **§5d** — renamed from "Identity confirmation" to "**Access-code
  gate**". Audit-correlation language removed. Verbatim
  security-boundary statement (including Network-tab visibility
  warning) added to the schema doc. *Source: GPT + Gemini
  (independently flagged similar overclaim).*
- **§5f** — provenance moved from print-time metadata mutation
  (which the browser cannot actually verify) to a rendered
  footer with a deterministic JSON state checksum via Web
  Crypto. Optional explicit "Export for archive" two-step flow
  is the only metadata-mutating path. *Source: GPT, refined by
  Gemini's determinism note.*
- **§5g** — global schema-order tab traversal replaced with
  region-level + workflow-level focus assertions. Cross-section
  traversal is explicitly not asserted. *Source: GPT.*
- **§6** — sequencing expands from 6 → 7 sets: `sanitized-html`
  is now its own set, `controls-and-branding` becomes
  `controls-and-branding-polish` with reduced scope,
  `binary-controls` is deferred. Set 1 grows to include the §3.0
  prelude, §3.1 sweep, and seeding of `docs/form-author-guide.md`.
  *Source: GPT's "split into smaller sets" recommendation,
  reshaped by user's deferral of file/signature.*
- **§7** — risk table expanded with mitigations for the new
  prelude, manifest archive, footer-based provenance,
  access-code rename, requiresHumanReview lifecycle, DOMPurify
  aging, and manual-review ritual decay.
- **§9** — critical files list updated: removed
  `accessControl`, `file`, `signature`, `lastPrintedAt`,
  `printedFrom`; added `accessCode`, `_superseded.md`,
  `form-author-guide.md`, `lessons-learned-archive.md`,
  `pdf-archival-upgrade.md`, `update-dompurify.*` scripts.

**Not incorporated** (with reason):

- Gemini #1 ("§10 is missing") — §10 was present in v1; Gemini
  likely lost count of headers or was served a truncated view.
  No action.

### v1 — 2026-05-18 (initial draft)

Initial proposal authored from plan mode after exploration of the
current repo and the two sibling UAT repos
(`uat-checklist-editor`, `dabbler-uat-dsl`). Approved by the user
for cross-AI review.

End of proposal.
