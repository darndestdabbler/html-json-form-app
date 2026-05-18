# Sanitized HTML Spec

> **Purpose:** Add AI-authored question-presentation surfaces to the
> renderer — a `questionHtml` per-field property and a new
> `html-block` field type — both gated by an inlined DOMPurify
> instance using `RETURN_DOM_FRAGMENT` + `appendChild` injection.
> Pin the DOMPurify release SHA that the maintenance scripts
> staged during `repo-rework`. Sanitization is mandatory and
> non-negotiable.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/sanitized-html/`
> **Prerequisite:** `repo-rework` session set complete
> (`docs/session-sets/repo-rework/change-log.md` exists). Strategic
> source-of-truth: `docs/planning/rework-proposal.md` §5a (HTML
> slice). The DOMPurify-update scripts at
> `scripts/update-dompurify.ps1` and `scripts/update-dompurify.sh`
> were shipped by `repo-rework` Session 3 with the placeholder
> SHA `PENDING-SET-6-PIN-BEFORE-FIRST-RUN`; this set's first
> session pins that placeholder to a real value.
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set as session set
> 6 of the seven-set rework sequence in `rework-proposal.md` §6,
> scaffolded by `set-scaffolding`. Per the named scope of the
> "Manual Review For Visual And Trust-Sensitive Output Changes"
> Principle in `docs/planning/project-guidance.md`, this set carries
> a mandatory human-review checkpoint covering the sanitizer
> allowlist and rendered AI-authored question HTML.

---

## Project Overview

The user's working assumption (per `rework-proposal.md` §5a): an AI
engine that prefilled a `.form.json` may also tailor each field's
*question framing* — embed a definition, link a citation, show an
example with `<code>`, surface a small `<table>` of reference
values, or provide a transitional `html-block` between fields. The
renderer needs to accept that HTML, sanitize it, and render it
safely.

The single non-negotiable rule (proposal §5a, emphasized by Gemini
review): **AI engines will emit `<script>`, event-handler
attributes, and `javascript:` URIs**. Without rigorous
sanitization this is self-served XSS. The renderer trusts the
schema author, not the schema-supplied HTML; a compromised schema
source is out of scope, but a benign schema author who pasted
unsanitized AI output is in scope.

This set ships:

- An inlined DOMPurify release pinned to a real SHA-256 hash (the
  `repo-rework` Session 3 scripts carry the placeholder; this set
  pins it).
- A `questionHtml` per-field property that replaces the default
  `fieldLabel` + `helpText` rendering with sanitized inline HTML
  for that field's question text. The input control itself is
  unchanged — data capture stays structured.
- A new `html-block` field type that renders sanitized HTML
  between fields for transitional / instructional content larger
  than a label. Display-only, no value, no `fieldId` required for
  data capture.
- The `RETURN_DOM_FRAGMENT` + `appendChild` injection pattern
  (per Gemini review — closes the mutation-XSS-via-template-
  parsing class of bugs).
- A curated allowlist starting from the proposal-§5a list and
  refined during implementation; everything outside the allowlist
  is stripped, including all `style` attributes. CSS classes from
  the schema's design tokens do styling.
- A dev-time log of every sanitization removal so an AI engine's
  flagrant emissions are visible during testing.

The `richtext` field type (also from §5a) is **deferred to set
7** per the §6 sequencing row: this set focuses on the sanitizer
surface area; set 7 picks up `richtext` (which reuses this set's
sanitizer) plus repeating-section min/max + branding additions.

No batch-validation, access-code, or branding work happens here.
Those land in sets 2 (done), 5, and 7.

---

## Feature 1: Inlined DOMPurify + SHA pinning + injection pattern + dev logging

### Scope

- **Pin the DOMPurify release SHA-256.** `scripts/update-dompurify.ps1`
  and `scripts/update-dompurify.sh` both carry the placeholder
  `PENDING-SET-6-PIN-BEFORE-FIRST-RUN`. Replace with the real
  lowercase-hex SHA-256 of the pinned DOMPurify release. The
  pinned version number lives in the same scripts.
- **Run the update script once** in the session-1 sandbox to
  perform the initial inlining of DOMPurify between the
  `<!-- BEGIN DOMPurify -->` / `<!-- END DOMPurify -->`
  sentinels in `renderer/index.html`. The inlined library is
  committed; the script is the maintenance path going forward.
- **DOM injection uses
  `DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true })`** —
  not `innerHTML` assignment. The returned `DocumentFragment` is
  appended via `appendChild`. This closes the mutation-XSS-via-
  template-parsing class of bugs (per Gemini review).
- **Allowlist baseline** (refined during implementation):
  ```
  p br ul ol li strong em code pre a[href] span[class]
  div[class] table thead tbody tr th td blockquote h3 h4 hr
  img[src,alt,width,height]
  ```
  - All `style` attributes blocked.
  - `<script>`, event handlers (`onclick=`, `onerror=`, …),
    `javascript:` URIs, and `data:` URIs in `href` blocked.
  - `<img>` allowed for AI-emitted illustrations, with only
    `src`, `alt`, `width`, `height`. `srcset` and tracking-
    pixel-friendly attributes blocked.
- **Sanitization-removal dev log.** During development (when
  `?dev=1` or a similar opt-in is set on the URL — the
  orchestrator picks the exact flag during implementation), the
  renderer collects DOMPurify's `removed` array per
  sanitization call and emits it to `console.warn` so an AI
  engine's flagrant emissions are visible to the developer.
  Off by default; never surfaced to end users.
- **Schema doc security model sentence** (per proposal §5a):
  the schema doc carries one sentence explicitly stating that
  *the renderer trusts the schema author, not the schema-
  provided HTML*. A compromised schema source is out of scope;
  an AI engine emitting a `<script>` payload is not.

### Standards

- The pinned DOMPurify release version and its SHA are
  recorded in `README.md`'s contributor section adjacent to the
  existing pointer to the update scripts. The SHA pin is the
  single point of truth shared between the scripts and the
  README — if they drift, the script wins and the README is
  corrected.
- The inlined DOMPurify lives between the existing
  `<!-- BEGIN DOMPurify -->` / `<!-- END DOMPurify -->`
  sentinels. Other code does not edit between those markers
  by hand; the script is the only writer.
- The `sanitizeAndAppend(targetEl, htmlString)` helper is a
  small wrapper that:
  - Calls `DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT:
    true })`.
  - Appends the returned fragment to `targetEl` via
    `appendChild`.
  - Returns DOMPurify's `removed` array so the dev log can
    inspect it.
  - Is the only path the renderer uses to surface AI-emitted
    HTML.
- The allowlist lives as a single named constant in the
  renderer's testable layer (e.g. `SANITIZER_ALLOWED`) so
  unit tests can assert it without DOM setup, and the
  manual-review checkpoint can inspect it.
- Strict unit tests cover the allowlist (each allowed tag
  survives, each blocked tag is stripped, every `style`
  attribute is removed, `javascript:` URIs in `href` are
  blocked). Mutation-XSS regression tests use known vector
  payloads (e.g., the historic `<noscript><p title="</noscript>
  …">` template-parsing trick) and assert the
  `RETURN_DOM_FRAGMENT` path neutralizes them.

---

## Feature 2: `questionHtml` per-field property + `html-block` field type + manual-review checkpoint

### Scope

- **`questionHtml` per-field property.** Optional. When present
  on a field, the renderer:
  - Replaces the standard `fieldLabel` + `helpText` rendering
    for that field's question text with the sanitized
    `questionHtml`.
  - Leaves the input control unchanged (still typed `text`,
    `number`, `dropdown`, etc.). Data capture stays
    structured.
  - **Still requires `fieldLabel`** as a plain-text fallback
    for accessibility tools (screen readers that pierce
    custom labels), for the validation summary listing, and
    for the pre-fill issues panel from set 2.
  - The sanitized fragment is wrapped in a host element that
    carries the existing field-label CSS class so visual
    treatment matches non-HTML labels.
- **`html-block` field type.** Display-only:
  - No value, no `fieldId` required for data capture (still
    required for nav targeting and `visibleWhen` references).
  - Renders sanitized HTML between fields for transitional /
    instructional content larger than a label. Distinct from
    the existing `label` field type, which is plain text only.
  - Skipped by validation (no value to validate).
  - Skipped by the pre-fill issues panel from set 2 (no field
    to flag).
- **Schema additions** (`schemas/form-schema.json`):
  - Optional `questionHtml` (string) property on the field
    base schema.
  - New `html-block` value in the field-type enum, with its
    own schema variant requiring `questionHtml` and forbidding
    `value`.
- **Mandatory manual-review checkpoint** (per the Manual
  Review Principle):
  - A human opens a sample form whose schema carries both a
    field with `questionHtml` and an `html-block` field.
  - Confirms the AI-authored question HTML renders as
    intended (tables, code blocks, links, inline emphasis).
  - Confirms a deliberately-malicious sample (script tag,
    `onerror=`, `javascript:` URI, mutation-XSS payload)
    renders with the dangerous parts stripped and the
    surrounding text intact.
  - Confirms `style="…"` attributes are stripped.
  - With `?dev=1` (or the implementation-chosen flag),
    confirms the dev log surfaces the removals.
  - Confirms the `fieldLabel` plain-text fallback is what a
    screen reader picks up (use a screen reader for at
    least one read; if not available, confirm `aria-label`
    or equivalent points to `fieldLabel`).
  - Confirms `html-block` content does not appear in the
    validation summary or pre-fill issues panel.
  - The human's go/no-go is recorded in the activity log
    alongside any qualitative comments.

### Standards

- New schema variants follow the existing camelCase rules.
  Schema-side validation of `questionHtml`/`html-block` is
  shape-only; the renderer's runtime sanitization is the
  security boundary (the JSON schema cannot meaningfully
  validate "this HTML string is safe").
- The renderer never sets `innerHTML` from `questionHtml` or
  `html-block` content. Every surfacing path is
  `sanitizeAndAppend`.
- The schema's `README.md` carries the single-sentence
  security model statement from §5a (verbatim per the
  Maintenance Rules below).
- Sample forms (`renderer/samples/*.form.json`) gain one
  fixture exercising both `questionHtml` and `html-block`
  with benign content, and one fixture exercising malicious
  payloads (separate file, clearly named, for regression-
  test fodder).
- Playwright structural assertions cover: the benign sample
  renders the AI HTML correctly; the malicious sample
  renders the same field shape with the dangerous parts
  absent (no `<script>` in DOM, no `onerror` attribute, no
  `javascript:` href); `html-block` is skipped by the
  validation summary.

---

## Session Plan

### Session 1 of 2: SHA pinning + DOMPurify inlining + sanitizer plumbing

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md` §5a** (HTML
   slice) and confirm the scope below matches it. If anything
   diverges, the proposal wins and the spec is corrected (per
   `set-scaffolding/spec.md` Maintenance Rules). Note in
   particular the `RETURN_DOM_FRAGMENT` requirement and the
   allowlist baseline.
2. **Pin the DOMPurify release SHA.** Pick the latest
   DOMPurify stable release, download its release artifact,
   compute its SHA-256, and update `EXPECTED_SHA256` /
   `$ExpectedSha256` in `scripts/update-dompurify.sh` and
   `scripts/update-dompurify.ps1` from
   `PENDING-SET-6-PIN-BEFORE-FIRST-RUN` to the real lowercase-
   hex digest. Record the version number in the same scripts.
3. **Run the update script** (`scripts/update-dompurify.ps1`
   on Windows; the `.sh` companion is the POSIX path) to
   perform the initial inlining into `renderer/index.html`
   between the `<!-- BEGIN DOMPurify -->` /
   `<!-- END DOMPurify -->` sentinels. Confirm the SHA check
   passes against the staged file.
4. **Update `README.md`** contributor section: name the
   pinned version, the SHA pin, and the quarterly /
   advisory-driven refresh cadence. The README already
   names the scripts (`repo-rework` Session 3 landed that);
   this step adds the version+SHA detail. Route the README
   delta via `route(task_type="summarization", max_tier=1)`.
5. **Implement `sanitizeAndAppend(targetEl, htmlString)`** in
   the renderer's testable layer. Uses
   `DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true })`
   + `appendChild`. Returns DOMPurify's `removed` array.
6. **Define `SANITIZER_ALLOWED`** as a single named constant
   per Feature 1. Use it to configure DOMPurify's allowlist
   in `sanitizeAndAppend`.
7. **Implement the dev-time sanitization log.** Off by
   default; opt-in via a URL flag the orchestrator chooses
   (e.g., `?dev=1`). When on, `sanitizeAndAppend` emits
   `console.warn` for non-empty `removed` arrays.
8. **Strict unit tests** for the allowlist (each allowed tag
   survives, each blocked tag is stripped, every `style`
   attribute is removed, `javascript:` URIs in `href` are
   blocked). Mutation-XSS regression tests use known vector
   payloads (e.g., the `<noscript>` template-parsing trick).
   Route the test-skeleton draft via
   `route(task_type="test-generation")`; the orchestrator
   reviews and integrates.
9. **Playwright structural assertions.** A small sample with
   `questionHtml` set (using the not-yet-wired property is
   fine for this session — the wiring lands in session 2)
   confirms that calling `sanitizeAndAppend` from a test
   harness produces a DOM fragment with the expected
   structure and that a malicious payload is neutralized.
10. **Playwright run.** Full suite green.
11. **Cross-provider session verification** via
    `route(task_type="session-verification")`. Include the
    renderer diff (sanitizer plumbing, allowlist constant,
    dev log), the diff to the two update scripts (SHA pin),
    the README delta, and the §5a extract from the proposal.
    Pre-validate any included JSON fixture in the orchestrator
    (`json.load`) before packaging the prompt, per the
    `Verifier Truncation` convention. Disclose that
    `questionHtml`, `html-block`, the schema additions, and
    the manual-review checkpoint land in session 2.
12. **Commit + push + notify.** Message: "Session 1 of 2
    (sanitized-html): SHA pin + DOMPurify inlining + sanitizer
    plumbing".

**Creates:**
`tests/sanitized-html.spec.js` (or split per orchestrator
judgment),
`docs/session-sets/sanitized-html/session-reviews/session-001.md`.
**Touches:** `renderer/index.html` (inlined DOMPurify +
sanitizer helper + dev log), `scripts/update-dompurify.ps1`,
`scripts/update-dompurify.sh`, `README.md`.
**Ends with:** DOMPurify pinned and inlined. `sanitizeAndAppend`
helper and allowlist constant live. Dev-time sanitization log
gated on a flag. Playwright green. Verification VERIFIED.
**Progress keys:** `session-1/proposal-reread`,
`session-1/sha-pin`,
`session-1/dompurify-inline-run`,
`session-1/readme-version-note`,
`session-1/sanitize-and-append`,
`session-1/sanitizer-allowed-const`,
`session-1/dev-log`,
`session-1/unit-tests`,
`session-1/playwright-structural`,
`session-1/playwright`,
`session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 2: `questionHtml` + `html-block` + schema doc + manual-review + set close

**Steps:**

1. **Re-read `rework-proposal.md` §5a** (HTML slice) one more
   time and reconcile any drift introduced in session 1.
2. **Extend `schemas/form-schema.json`** with:
   - Optional `questionHtml` (string) property on the field
     base schema.
   - `html-block` value in the field-type enum, with a schema
     variant requiring `questionHtml` and forbidding `value`.
3. **Implement the `questionHtml` rendering path** in the
   renderer. When a field has `questionHtml`, surface it via
   `sanitizeAndAppend` into the field's label host element.
   `fieldLabel` remains the plain-text fallback for
   accessibility and for the validation summary listing.
4. **Implement the `html-block` field type.** Display-only:
   sanitized HTML between fields, no value, skipped by
   validation, skipped by the pre-fill issues panel.
5. **Update `schemas/README.md`** with:
   - The verbatim single-sentence security model statement
     from §5a (reproduced in Maintenance Rules below).
   - Documentation for `questionHtml` and `html-block`,
     including the `fieldLabel`-as-fallback rule.
   - The allowlist baseline as a doc-level reference.
6. **Add sample fixtures** under `renderer/samples/`:
   - One benign fixture exercising both `questionHtml` and
     `html-block` with realistic AI-authored content (table,
     code, link, emphasis).
   - One malicious fixture exercising the
     payloads-to-be-stripped (script tag, `onerror=`,
     `javascript:` URI, mutation-XSS payload). Clearly named
     (e.g., `xss-regression.form.json`) so its purpose is
     obvious.
7. **Playwright structural assertions** covering: benign
   rendering succeeds; malicious payloads produce a DOM with
   the dangerous parts absent; `html-block` is skipped by the
   validation summary; `fieldLabel` is what `aria-label` or
   the accessible name resolves to when `questionHtml` is
   set.
8. **Playwright run.** Full suite green.
9. **Cross-provider session verification.** Include the
   renderer diff (`questionHtml` path, `html-block` field
   type), the schema diff (additions + enum), the schema
   README diff, the two new sample fixtures (after
   `json.load` pre-validation per the `Verifier Truncation`
   convention), and the §5a extract.
10. **Pre-validate any large fixture JSON in the orchestrator**
    (`json.load`) before sending it to the verifier, per the
    `Verifier Truncation` convention in
    `docs/planning/project-guidance.md`. The malicious-payload
    fixture deserves particular care because it contains
    deliberately weird HTML strings that JSON parsers can
    still digest, but only `json.load` proves the file's
    structural integrity ahead of the verifier truncation
    window.
11. **Mandatory manual-review checkpoint.** The orchestrator:
    - Serves the renderer locally (`npx http-server renderer
      -p 8080 -c-1`).
    - Loads the benign sample and confirms the AI-authored
      HTML renders as intended.
    - Loads the malicious sample and confirms the dangerous
      parts are absent from the DOM.
    - With `?dev=1` (or the chosen flag), confirms the dev
      log surfaces the removals.
    - For at least one field with `questionHtml`, confirms
      the screen reader / accessible name picks up
      `fieldLabel`, not the rendered HTML.
    - Confirms `html-block` does not appear in the
      validation summary or pre-fill issues panel.
    - Records the human's go/no-go and any qualitative
      comments in the activity log via `log.log_step()`.
    - If the human flags a defect, fix it and re-issue the
      checkpoint. Do not close the session until the human's
      go is recorded.
12. **Generate `change-log.md` for the `sanitized-html`
    set** via `route(task_type="summarization", max_tier=1)`.
    Last session of the set, so the change-log lands with
    this session's commit (per workflow Step 8).
13. **Commit + push + notify.** Message: "Session 2 of 2
    (sanitized-html): questionHtml + html-block + schema
    doc + manual-review + set close".
14. **Step 9 reorganization review** (post-notify) per the
    workflow. Likely candidates: the `sanitizeAndAppend`
    pattern may justify a project-guidance Convention if
    set 7 adds additional consumers (`richtext`,
    `footer.html`); the review is mandatory either way.

**Creates:**
`docs/session-sets/sanitized-html/change-log.md`,
`docs/session-sets/sanitized-html/session-reviews/session-002.md`,
`renderer/samples/<benign-html-sample>.form.json`,
`renderer/samples/xss-regression.form.json`.
**Touches:** `renderer/index.html`, `schemas/form-schema.json`,
`schemas/README.md`, `tests/sanitized-html.spec.js` (extended).
**Ends with:** Set `sanitized-html` marked complete with a
change-log. `questionHtml` and `html-block` live. Schema doc
carries the verbatim security-model sentence and full
documentation for both new surfaces. Playwright green.
Reorganization review complete.
**Progress keys:** `session-2/proposal-reread`,
`session-2/schema-question-html`,
`session-2/schema-html-block`,
`session-2/render-question-html`,
`session-2/render-html-block`,
`session-2/schema-readme`,
`session-2/samples`,
`session-2/playwright-structural`,
`session-2/playwright`,
`session-2/verification`,
`session-2/json-prevalidate`,
`session-2/manual-review`,
`session-2/change-log`,
`session-2/commit-push-notify`,
`session-2/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **The `rework-proposal.md` §5a (HTML slice) is canonical.**
  When this spec and the proposal disagree about scope, the
  proposal wins and the spec is corrected. New questions
  (e.g., adding tags to the allowlist) go to a future proposal
  revision, not into the spec by stealth.
- **Sanitization is mandatory and non-negotiable.** Every path
  that surfaces schema-supplied HTML goes through
  `sanitizeAndAppend`. There is no `innerHTML` assignment from
  schema content. There is no "trusted source" bypass. A
  reviewer who proposes an unsanitized fast path is rejected
  on the spot.
- **`questionHtml` and `html-block` are additive.** No schema-
  field deletion or rename happens in this set. Existing
  samples without `questionHtml` or `html-block` must load
  cleanly with zero behavior change. No special verifier
  disclosure required on those grounds.
- **The schema doc security-model statement is verbatim.**
  Session 2 step 5 reproduces this sentence in
  `schemas/README.md` exactly:
  >
  > The renderer trusts the schema author, not the schema-
  > provided HTML.
- **The pinned DOMPurify SHA is the source of truth.** Once
  pinned in session 1, the SHA in
  `scripts/update-dompurify.ps1` and `scripts/update-dompurify.sh`
  is the canonical value. The README's contributor section
  echoes the version and SHA but is not the authority; if
  they drift, the scripts win and the README is corrected.
- **Mutation-XSS is the lurking failure.** The
  `RETURN_DOM_FRAGMENT` + `appendChild` pattern is a contract,
  not an optimization. Unit tests must include at least one
  known mutation-XSS-via-template-parsing vector and assert
  it is neutralized. Any future allowlist expansion must
  re-run those tests.
- **Manual review checkpoint is MANDATORY for this set** per
  the named scope of the `Manual Review For Visual And
  Trust-Sensitive Output Changes` Principle in
  `docs/planning/project-guidance.md` — the sanitizer
  allowlist is one of the four named surfaces. The human's
  go is required before session 2 is marked complete.
- **The `richtext` field type is out of scope.** It lands in
  set 7 (`controls-and-branding-polish`) which reuses this
  set's `sanitizeAndAppend` helper. Any session 2 verifier
  finding that flags missing `richtext` should be answered
  with an out-of-scope disclosure pointing at set 7.
- **Playwright pass-condition for the set:** the full
  `npx playwright test` suite is green at the end of every
  session. Structural sanitizer assertions (allowed tags
  survive, blocked tags stripped, no `style` attributes, no
  `javascript:` URIs in `href`, mutation-XSS vectors
  neutralized) are hard failures; allowlist-aesthetic
  judgment (does the rendered output read as intended) is
  reserved for the manual-review checkpoint.
- **Route narrative prose via `route(task_type="summarization",
  max_tier=1)`** per the existing Workflow Expectations
  convention — applies to the README delta in session 1 and
  the change-log generation in session 2. Spec authoring
  itself is not routed; this set authors none.

End of spec.
