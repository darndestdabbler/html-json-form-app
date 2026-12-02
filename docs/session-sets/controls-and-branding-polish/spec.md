# Controls And Branding Polish Spec

> **Purpose:** Close out the seven-set rework with the remaining
> form-control work — `richtext` (sanitized via set 6's helper),
> repeating-section min/max with inline errors — and the branding
> extensions: `colors.secondary` / `colors.danger`, `footer.text` /
> `footer.html` (sanitized), `favicon`, and contrast-validation
> warnings surfaced in the existing validation summary.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/controls-and-branding-polish/`
> **Prerequisite:** `sanitized-html` session set complete
> (`docs/session-sets/sanitized-html/change-log.md` exists). The
> `richtext` field type and `footer.html` both depend on the
> sanitizer plumbing (`sanitizeAndAppend`, `SANITIZER_ALLOWED`)
> shipped in set 6. Strategic source-of-truth:
> `docs/planning/rework-proposal.md` §5a (controls remainder) and
> §5e (branding extensions).
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set as session set
> 7 of the seven-set rework sequence in `rework-proposal.md` §6,
> scaffolded by `set-scaffolding`. Per the named scope of the
> "Manual Review For Visual And Trust-Sensitive Output Changes"
> Principle in `docs/planning/project-guidance.md`, this set carries
> a mandatory human-review checkpoint covering brand-color
> combinations and the rendered footer.

---

## Project Overview

The renderer's form controls and branding are already strong (per
`rework-proposal.md` §5a and §5e). What is missing is the cluster
of small extensions that turn it into a finished product:

- A `richtext` field type for the rare case where the user needs
  to author short formatted content (bold / italic / list) inline.
  Behind a schema flag so the default footprint stays clean.
  Output sanitized through the same `sanitizeAndAppend` helper
  shipped in set 6.
- Repeating-section min/max enforced at the schema level with an
  inline error — today the renderer silently caps repeating-row
  counts, which surprises users.
- Branding additions:
  - `colors.secondary` and `colors.danger` so error and required
    treatments come from the brand palette, not hard-coded
    tokens.
  - `footer.text` (plain) and `footer.html` (sanitized via the
    set-6 helper) for compliance footers.
  - `favicon` for browser-tab branding.
- Contrast-validation warnings in the existing validation summary
  (from set 2) when a brand-supplied color combination fails the
  WCAG 2.1 AA contrast check against declared text colors.

This is the last set of the seven-set rework. The change-log
written in session 3 marks the rework sequence complete.

Design rationale lives in `rework-proposal.md` §5a (controls
remainder) and §5e (branding); this spec references those
sections rather than restating them.

No batch-validation, access-code, sanitizer-plumbing, or print-
provenance work happens here. Those landed in sets 2, 5, 6, and
4 respectively.

---

## Feature 1: `richtext` field type + repeating-section min/max

### Scope

- **`richtext` field type.**
  - Behind a schema flag (an explicit field-type enum value
    `richtext`, not a property on existing types) to keep the
    default footprint clean.
  - Minimal contenteditable surface: bold, italic, unordered
    list. No tables, no images, no headings, no styles. The
    intent is structured prose, not a CMS.
  - Output is HTML, serialized into the field's value on
    every input event.
  - Display of the saved value uses `sanitizeAndAppend` from
    set 6 with the existing allowlist — `<strong>`, `<em>`,
    `<ul>`, `<ol>`, `<li>`, `<p>`, `<br>` are the
    `richtext`-relevant subset.
  - Validation operators that apply to strings (`required`,
    `maxLength`) apply against the *plain-text* extraction of
    the field's value (stripped of tags) so users cannot
    inflate character counts with empty `<p>` tags.
  - Pre-fill validation (set 2) treats a malformed `richtext`
    payload — anything `sanitizeAndAppend` strips entirely —
    as an issue surfaced in the pre-fill issues panel.
- **Repeating-section min/max.**
  - New `repeatingMin` and `repeatingMax` properties on
    repeating-section definitions in the schema. Both
    optional. `repeatingMin` defaults to 0; `repeatingMax`
    defaults to unbounded.
  - Inline error rendered beneath the repeating section when
    the current row count is outside `[repeatingMin,
    repeatingMax]`. The error participates in the validation
    summary and the set-2 pre-fill issues panel.
  - The Add Row button is disabled (with an explanatory
    tooltip) when adding would exceed `repeatingMax`. The
    Remove Row button is disabled (with an explanatory
    tooltip) when removing would drop below `repeatingMin`.
  - Existing samples that omit `repeatingMin` / `repeatingMax`
    behave exactly as they do today (unbounded behavior).

### Standards

- The `richtext` editor is keyboard-operable: Ctrl/Cmd+B for
  bold, Ctrl/Cmd+I for italic, Tab continues form tab order
  (does not insert a tab character), and a visible-focus
  treatment from the existing token set.
- `richtext` serialization is done through a single small
  helper `serializeRichtext(rootEl)` that returns the same
  HTML structure `sanitizeAndAppend` will accept on the
  re-render. The serializer is pure (over the root element's
  current DOM) and strict-unit-testable with a JSDOM-style
  harness.
- The plain-text extraction helper `extractPlainText(html)`
  is pure (string in, string out). Used by `maxLength` and
  by any other length-sensitive validator. Strict-unit-
  tested.
- The repeating-section min/max disable-and-tooltip pattern
  uses the existing button-disabled tokens and ARIA
  attributes (`aria-disabled`, `aria-describedby` pointing
  at the inline tooltip element). No new tokens.
- Strict unit tests cover `serializeRichtext`,
  `extractPlainText`, and the min/max boundary conditions
  (count < min, count = min, count = max, count > max).
- Playwright covers the visible affordances (keyboard
  shortcuts trigger formatting, Add Row disables at
  `repeatingMax`, Remove Row disables at `repeatingMin`,
  inline error appears when the count is out of range).

---

## Feature 2: Branding extensions — colors, footer, favicon

### Scope

- **`colors.secondary` and `colors.danger`.** Optional schema
  fields under the existing `colors` block. Defaults preserve
  current behavior:
  - `colors.secondary` — used for the topbar secondary actions
    (Print/Save as PDF from set 4, Export-for-archive from
    set 4). Default: the current hard-coded secondary color
    token.
  - `colors.danger` — used for required-field markers and
    invalid-field treatments. Default: the current hard-
    coded danger color token.
- **`footer.text` and `footer.html`.** New optional `footer`
  block at the schema's top level:
  ```json
  "footer": {
    "text": "© 2026 ExampleOrg. All rights reserved.",
    "html": "<p>... sanitized HTML ...</p>"
  }
  ```
  - If both are present, the renderer prefers `footer.html`
    (sanitized via `sanitizeAndAppend` from set 6) and uses
    `footer.text` as a screen-reader fallback / no-script
    fallback.
  - If only `footer.text`, plain text is rendered.
  - The footer appears at the bottom of the form *on screen*.
    The print-stylesheet footer from set 4 is unchanged —
    it is the provenance footer, not the branding footer.
    Both can coexist on a printed page.
- **`favicon`.** New optional top-level schema field with a
  URL or `data:` URI. When present, the renderer injects a
  `<link rel="icon" href="…">` into `<head>` on form load.
  When absent, no favicon is set (the static host's default
  applies). `data:` URIs are accepted for favicons
  specifically since the renderer's single-file delivery
  target precludes asset-loading paths.

### Standards

- All three additions are additive — no deletion, no rename
  of any existing schema field. Existing samples must load
  cleanly with zero visual change.
- `colors.secondary` and `colors.danger` flow through CSS
  custom properties (`--color-secondary`,
  `--color-danger`) set on the document root from the
  schema, per the existing branding pattern.
- `footer.html` is the only branding surface that takes
  HTML. It uses `sanitizeAndAppend` from set 6 with the
  existing allowlist — no special allowlist branch. The
  footer is `<footer role="contentinfo">` so assistive tech
  recognizes it.
- The favicon injection is one path: read the schema,
  insert/replace the `<link rel="icon">`. On schema-switch
  (the renderer can load a different form mid-session) the
  prior favicon is replaced rather than appended.
- Strict unit tests cover:
  - CSS-custom-property assignment from `colors.secondary`
    / `colors.danger`.
  - The `footer.html`-preferred / `footer.text`-fallback
    selection logic.
  - The favicon injection helper (with a JSDOM-style
    harness so DOM head-manipulation is observable without
    a browser).

---

## Feature 3: Contrast-validation warnings + manual-review checkpoint + set close

### Scope

- **Contrast-validation warnings.** When the schema's
  `colors` block sets any combination that fails WCAG 2.1
  AA contrast against the declared text color (3:1 for
  large text, 4.5:1 for normal text), the renderer surfaces
  a warning entry in the existing validation summary (from
  set 2) and in the pre-fill issues panel (also from set 2).
  - Warnings are non-blocking. They do not prevent Save or
    Save & Mark Submitted. They do appear in the topbar
    badge count from set 2 if it groups warnings with
    errors (the orchestrator picks the grouping during
    implementation).
  - The warning text identifies the failing combination by
    role (e.g., "Brand primary on surface fails 4.5:1
    contrast (measured 3.7:1)"). It does not propose a fix
    — the schema author chose the color, the renderer
    reports the consequence.
- **Contrast computation** uses a small pure
  `relativeLuminance(hexColor)` helper plus a
  `contrastRatio(hexA, hexB)` helper. Both strict-unit-
  tested. The renderer iterates the schema's color pairs on
  load and emits one warning per failing pair.
- **Mandatory manual-review checkpoint** (per the Manual
  Review Principle):
  - A human opens a sample form whose schema sets
    `colors.secondary`, `colors.danger`, `footer.html`, and
    `favicon`. The orchestrator records the unhashed
    color values in the activity log so the human can
    visually compare.
  - Confirms the secondary-color buttons (Print/Save as
    PDF, Export-for-archive) read as intended.
  - Confirms the danger-color treatment on a required
    field reads as intended.
  - Confirms the footer renders, the sanitized HTML is
    correct, the favicon appears in the browser tab.
  - Confirms a deliberately-failing color combination (a
    schema variant with `colors.primary` close to
    `colors.surface`) produces a contrast warning in the
    validation summary with the documented format.
  - Records the human's go/no-go and any qualitative
    comments in the activity log.
- **Set close.** Session 3 is the last session of the
  seven-set rework. The change-log written here marks the
  rework sequence complete and references the prior six
  change-logs.

### Standards

- The contrast helpers (`relativeLuminance`, `contrastRatio`)
  are pure functions over hex strings. Strict-unit-tested
  without DOM setup.
- Hex normalization (3-digit vs 6-digit, optional alpha)
  lives in a single named helper so all contrast paths use
  the same parser.
- The warning rendering reuses the existing validation-
  summary markup and CSS tokens — no new ad-hoc styles.
- The Playwright suite covers a sample with deliberately-
  failing brand colors and asserts the contrast warning
  appears in the validation summary.

---

## Session Plan

### Session 1 of 3: `richtext` field type + repeating-section min/max

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md` §5a (controls
   remainder)** and confirm the scope below matches it. If
   anything diverges, the proposal wins and the spec is
   corrected (per `set-scaffolding/spec.md` Maintenance
   Rules).
2. **Implement `serializeRichtext(rootEl)`** and
   `extractPlainText(html)` in the renderer's testable layer.
   Pure functions. Strict-unit-tested with a JSDOM-style
   harness so the unit layer stays fast.
3. **Implement the `richtext` field type.** Contenteditable
   surface; Ctrl/Cmd+B / Ctrl/Cmd+I / list-toggle keyboard
   shortcuts; Tab continues form tab order; serialization
   on input via `serializeRichtext`; display of the saved
   value via `sanitizeAndAppend` from set 6.
4. **Wire `required` and `maxLength` against the plain-text
   extraction** — call `extractPlainText` from the
   validators so users cannot inflate character counts with
   empty markup.
5. **Schema additions** to `schemas/form-schema.json`:
   - `richtext` value in the field-type enum.
   - `repeatingMin` and `repeatingMax` (integers) on
     repeating-section definitions.
6. **Implement repeating-section min/max enforcement.**
   Add Row disabled at `repeatingMax`; Remove Row disabled
   at `repeatingMin`; inline error when the count is out of
   range; participation in the set-2 validation summary
   and pre-fill issues panel.
7. **Strict unit tests** for `serializeRichtext`,
   `extractPlainText`, and the min/max boundary conditions.
   Route the test-skeleton draft via
   `route(task_type="test-generation")`; the orchestrator
   reviews and integrates.
8. **Playwright structural assertions.** Sample with a
   `richtext` field: keyboard shortcuts trigger formatting,
   the saved value's plain-text extraction is what
   `maxLength` measures, the re-render uses
   `sanitizeAndAppend`. Sample with `repeatingMin`/`Max`:
   Add Row disables at the cap, Remove Row disables at the
   floor, inline error appears when out of range.
9. **Playwright run.** Full suite green.
10. **Cross-provider session verification** via
    `route(task_type="session-verification")`. Include the
    renderer diff (richtext editor, repeating-section
    min/max), the schema diff (richtext enum,
    repeatingMin/Max), and the §5a (controls remainder)
    extract. Disclose that branding extensions and the
    contrast-validation warnings land in sessions 2-3 and
    are intentionally out of scope here.
11. **Commit + push + notify.** Message: "Session 1 of 3
    (controls-and-branding-polish): richtext + repeating-
    section min/max".

**Creates:**
`tests/controls-and-branding-polish.spec.js` (or split per
orchestrator judgment),
`docs/session-sets/controls-and-branding-polish/session-reviews/session-001.md`.
**Touches:** `renderer/index.html`, `schemas/form-schema.json`.
**Ends with:** `richtext` field type live with keyboard support
and plain-text-based validators. Repeating-section min/max
enforced with inline error. Playwright green. Verification
VERIFIED.
**Progress keys:** `session-1/proposal-reread`,
`session-1/serialize-richtext`,
`session-1/extract-plain-text`,
`session-1/richtext-field`,
`session-1/plain-text-validators`,
`session-1/schema-richtext-and-min-max`,
`session-1/repeating-min-max`,
`session-1/unit-tests`,
`session-1/playwright-structural`,
`session-1/playwright`,
`session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 3: Branding extensions — colors, footer, favicon

**Steps:**

1. **Re-read `rework-proposal.md` §5e** and reconcile any
   drift introduced in session 1.
2. **Schema additions** to `schemas/form-schema.json`:
   - `colors.secondary` and `colors.danger` (hex strings)
     under the existing `colors` block.
   - New top-level `footer` block with `text` and `html`
     properties.
   - New top-level `favicon` field (URL or `data:` URI).
3. **Wire `colors.secondary` / `colors.danger`** through CSS
   custom properties (`--color-secondary`, `--color-danger`).
   Update the renderer's CSS to consume the new properties
   where the secondary actions and danger treatments live.
4. **Implement the `footer` rendering.** `<footer
   role="contentinfo">` at the bottom of the form on screen.
   When `footer.html` is set, surface via `sanitizeAndAppend`
   from set 6. When only `footer.text`, plain text. When both,
   `footer.html` is the rendered output and `footer.text` is
   the screen-reader fallback.
5. **Implement the favicon injection helper.** Read schema,
   insert/replace the `<link rel="icon" href="…">` in
   `<head>`. On schema switch, replace the prior link rather
   than append.
6. **Update `schemas/README.md`** with the three branding
   additions, the explicit precedence of `footer.html` over
   `footer.text`, and the **contrast-validation expectation
   from `rework-proposal.md` §5e**: any brand-supplied color
   combination must clear WCAG 2.1 AA against the declared
   text colors; the renderer surfaces a warning in the
   validation summary if a combination fails (session 3
   wires the runtime check). Route the README delta via
   `route(task_type="summarization", max_tier=1)`.
7. **Strict unit tests** for:
   - CSS-custom-property assignment from the new color
     fields.
   - The `footer.html`-preferred / `footer.text`-fallback
     selection logic.
   - The favicon injection helper.
8. **Playwright structural assertions.** Sample exercising
   all three: the secondary-color CSS custom property is
   set, the footer renders with the sanitized HTML, the
   favicon `<link>` is present in `<head>`.
9. **Playwright run.** Full suite green.
10. **Cross-provider session verification.** Include the
    renderer diff, the schema diff, the schema README diff,
    and the §5e extract. Disclose that the contrast-validation
    warnings and the manual-review checkpoint land in
    session 3.
11. **Commit + push + notify.** Message: "Session 2 of 3
    (controls-and-branding-polish): colors + footer +
    favicon".

**Creates:**
`docs/session-sets/controls-and-branding-polish/session-reviews/session-002.md`.
**Touches:** `renderer/index.html`, `schemas/form-schema.json`,
`schemas/README.md`,
`tests/controls-and-branding-polish.spec.js` (extended).
**Ends with:** Brand-color secondary/danger flows. Footer
renders with sanitized HTML and plain-text fallback. Favicon
injected from schema. Playwright green. Verification VERIFIED.
**Progress keys:** `session-2/proposal-reread`,
`session-2/schema-branding-additions`,
`session-2/css-custom-properties`,
`session-2/footer-render`,
`session-2/favicon-inject`,
`session-2/schema-readme`,
`session-2/unit-tests`,
`session-2/playwright-structural`,
`session-2/playwright`,
`session-2/verification`,
`session-2/commit-push-notify`.

---

### Session 3 of 3: Contrast warnings + manual-review checkpoint + set close

**Steps:**

1. **Re-read `rework-proposal.md` §5e** one more time and
   reconcile any drift introduced in sessions 1-2.
2. **Implement `relativeLuminance(hexColor)` and
   `contrastRatio(hexA, hexB)`** in the renderer's testable
   layer. Pure functions over hex strings; hex normalization
   in a single named helper.
3. **Implement contrast-validation warnings.** On form load,
   iterate the schema's color pairs (primary on surface,
   onSurface on surface, secondary on surface, danger on
   surface). For each pair that fails WCAG 2.1 AA contrast
   (3:1 large / 4.5:1 normal), emit a warning to the
   existing validation summary and pre-fill issues panel
   from set 2.
4. **Strict unit tests** for `relativeLuminance`,
   `contrastRatio`, and the warning-emission helper.
5. **Playwright structural assertion.** Sample with a
   deliberately-failing brand-color combination: the
   warning appears in the validation summary with the
   documented format and does not block Save.
6. **Playwright run.** Full suite green.
7. **Cross-provider session verification.** Include the
   renderer diff, the contrast-helper unit tests, the
   deliberately-failing sample, and the §5e extract.
   Pre-validate the deliberately-failing sample JSON in the
   orchestrator (`json.load`) before packaging, per the
   `Verifier Truncation` convention.
8. **Pre-validate any large fixture JSON in the orchestrator**
   (`json.load`) before sending it to the verifier, per the
   `Verifier Truncation` convention in
   `docs/planning/project-guidance.md`.
9. **Mandatory manual-review checkpoint.** The orchestrator:
   - Serves the renderer locally (`npx http-server renderer
     -p 8080 -c-1`).
   - Loads a sample exercising `colors.secondary`,
     `colors.danger`, `footer.html`, and `favicon`.
   - Asks the human to confirm the secondary-color buttons
     read as intended.
   - Asks the human to confirm the danger-color treatment
     on a required field reads as intended.
   - Asks the human to confirm the footer renders, the
     sanitized HTML is correct, the favicon appears in the
     browser tab.
   - Loads a sample with deliberately-failing brand colors
     and asks the human to confirm the contrast warning
     appears in the validation summary with the documented
     format.
   - Records the human's go/no-go and any qualitative
     comments in the activity log via `log.log_step()`.
   - If the human flags a defect, fix it and re-issue the
     checkpoint. Do not close the session until the human's
     go is recorded.
10. **Generate `change-log.md` for the
    `controls-and-branding-polish` set** via
    `route(task_type="summarization", max_tier=1)`. This is
    the last session of the set, so the change-log lands
    with this session's commit. Because this is also the
    last set of the seven-set rework sequence, the change-
    log should call out the sequence-close and reference
    the prior six set change-logs by path.
11. **Commit + push + notify.** Message: "Session 3 of 3
    (controls-and-branding-polish): contrast warnings +
    manual-review + set close + rework-sequence close".
12. **Step 9 reorganization review** (post-notify) per the
    workflow. With seven sets now closed, the review has
    accumulated material across multiple contexts. Likely
    candidates:
    - Promote `sanitizeAndAppend` usage rule to a
      Convention if sets 6 and 7 both used it (true by
      this point — `questionHtml`/`html-block` in set 6
      and `richtext`/`footer.html` in set 7).
    - Demote any Lesson whose driving incident has clearly
      passed (e.g., a workaround that landed in two sets'
      conventions and no longer requires individual
      vigilance).
    - The review is mandatory either way.

**Creates:**
`docs/session-sets/controls-and-branding-polish/change-log.md`,
`docs/session-sets/controls-and-branding-polish/session-reviews/session-003.md`.
**Touches:** `renderer/index.html`,
`tests/controls-and-branding-polish.spec.js` (extended).
**Ends with:** Set `controls-and-branding-polish` marked
complete with a change-log that also closes the seven-set
rework sequence. Contrast warnings surface in the validation
summary. Brand-color combinations are auditable on load.
Playwright green. Reorganization review complete.
**Progress keys:** `session-3/proposal-reread`,
`session-3/luminance-and-ratio`,
`session-3/contrast-warnings`,
`session-3/unit-tests`,
`session-3/playwright-structural`,
`session-3/playwright`,
`session-3/verification`,
`session-3/json-prevalidate`,
`session-3/manual-review`,
`session-3/change-log`,
`session-3/commit-push-notify`,
`session-3/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **The `rework-proposal.md` §5a (controls remainder) and §5e
  are canonical.** When this spec and the proposal disagree
  about scope, the proposal wins and the spec is corrected.
  New questions (e.g., expanding `richtext` to support tables
  or headings) go to a future proposal revision, not into the
  spec by stealth.
- **`richtext`, `repeatingMin`/`Max`, the branding fields, and
  the contrast warnings are all additive.** No schema-field
  deletion or rename happens in this set. Existing samples
  must load cleanly with zero visual change when none of
  these additions are present.
- **All HTML surfaces use `sanitizeAndAppend` from set 6.**
  The `richtext` re-render and the `footer.html` render are
  both consumers. No `innerHTML` assignment from schema
  content. This is the same non-negotiable rule from set 6's
  Maintenance Rules; it is reaffirmed here because this set
  adds two more consumers.
- **The contrast-warning text is informative, not
  prescriptive.** Reports the failing pair and the measured
  ratio. Does not propose a fix or a replacement color. The
  schema author chose the palette; the renderer reports the
  consequence.
- **Manual review checkpoint is MANDATORY for this set** per
  the named scope of the `Manual Review For Visual And
  Trust-Sensitive Output Changes` Principle in
  `docs/planning/project-guidance.md` — brand-color
  combinations are one of the four named surfaces. The
  human's go is required before session 3 is marked
  complete.
- **`richtext` plain-text extraction is load-bearing.**
  `required` and `maxLength` against raw HTML would let
  users inflate counts with `<p></p>` padding. The
  `extractPlainText` helper is the single point of
  enforcement; if a future validator needs string length
  on `richtext`, it routes through `extractPlainText` too.
- **Sequence close in session 3.** This is the last session
  of the last set of the seven-set rework. The change-log
  written here is the rework's terminal artifact and should
  reference the prior six change-logs by path
  (`docs/session-sets/<name>/change-log.md`) so a future
  reader can trace the sequence.
- **Playwright pass-condition for the set:** the full
  `npx playwright test` suite is green at the end of every
  session. Structural assertions (richtext keyboard
  shortcuts, repeating min/max disables, CSS custom
  properties set, footer rendered, favicon injected,
  contrast warning emitted on a deliberately-failing
  sample) are hard failures; visual-quality judgment is
  reserved for the manual-review checkpoint.
- **Route narrative prose via `route(task_type="summarization",
  max_tier=1)`** per the existing Workflow Expectations
  convention — applies to the README delta in session 2
  and the change-log generation in session 3. Spec authoring
  itself is not routed; this set authors none.

End of spec.
