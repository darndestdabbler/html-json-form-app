# Change Log: form-schema-renderer

This document summarizes the deliverables for the `form-schema-renderer`
session set. The purpose of this set was to design the JSON form schema
and build a single-file HTML renderer that opens `.form.json` files,
renders them as interactive forms, validates input, and saves the
completed form back to JSON. The set completed on 2026-04-19.

## Deliverables

- **`schemas/form-schema.json`** -- JSON Schema (draft 2020-12)
  describing the full `.form.json` contract: form metadata, standard /
  repeating / tabbed sections, optional left-navigation metadata, every
  supported field type, option arrays, validation rules, and
  conditional visibility.
- **`schemas/README.md`** -- schema quick-reference covering structure,
  section types, navigation metadata, and the field-type table.
- **`renderer/samples/simple-contact.form.json`** -- a single standard
  section exercising text, email, phone (with input mask), and textarea
  fields plus length and pattern validation.
- **`renderer/samples/expense-report.form.json`** -- a mixed form with
  two standard sections, one repeating section, left-navigation groups,
  `visibleWhen` on the denial-reason field, and a cross-field
  `customRule` validating that trip end >= trip start.
- **`renderer/samples/employee-onboarding.form.json`** -- a tabbed
  section (Personal Info / Employment / Benefits) with radio, checkbox
  group, dropdown, checkbox, date fields, and child-subgroup navigation
  targets.
- **`renderer/index.html`** -- the single-file HTML renderer. Produces:
  - File System Access API open/save with file-input + download
    fallback for unsupported browsers.
  - Rendering of standard, repeating, and tabbed sections with tab
    state persisted in `configuration.activeTabs`.
  - Every supported field type (text, textarea, number, currency, date,
    time, datetime, email, phone, checkbox, checkbox-group, radio,
    dropdown, label).
  - Left-panel navigation plus a mobile jump-to-section select, both
    synced to scroll position and capable of activating tabs and
    repeating-row targets.
  - Two-way data binding that mutates the in-memory model on edit and
    serializes it on save, including repeating-section `rows` arrays.
  - Status transitions (`blank` -> `in-progress` on first edit,
    `in-progress` -> `submitted` on Save & Mark Submitted).
  - Inline validation for `required`, `minLength`/`maxLength`,
    `pattern` (+ `patternMessage`), `min`/`max` for numeric, currency,
    date, datetime, and time, and `inputMask` formatting for text and
    phone inputs.
  - Cross-field `customRule` parser supporting
    `field:<id> <op> field:<id>` and `field:<id> <op> <literal>` with
    `<`, `<=`, `>`, `>=`, `==`, `!=`.
  - Conditional visibility via `visibleWhen` with `equals`,
    `notEquals`, `in`, `notEmpty`, and `empty` operators.
  - Validation summary bar (aria-live) tracking required-remaining and
    rule-failure counts, and disabling Save & Mark Submitted whenever
    either is nonzero. Submit attempts scroll to the first unresolved
    problem and activate its tab.
  - Accessibility wiring: labels, `role=tablist`/`tab`/`tabpanel`,
    `role=radiogroup`/`group`, `aria-required`, `aria-invalid`,
    `aria-describedby` linking inputs to error text.
  - Print-friendly layout that hides toolbar/navigation/action rows and
    un-hides all tab panels so a paper copy shows everything entered.
- **`renderer/README.md`** -- user-facing documentation covering
  browser requirements, open/save workflow, supported field types and
  validation rules, input-mask and customRule syntax, accessibility
  notes, and a pointer to the human UAT checklist.
- **`docs/session-sets/renderer-uat/renderer-uat-checklist.json`** --
  updated to add human checks for the validation summary bar,
  cross-field rules, input mask behavior, and print layout; older items
  from the renderer-uat session 1 remain in place.

## Verification

All four sessions completed cross-provider verification via
`route(task_type="session-verification")`:

- **Session 1:** Verified (Opus, round 2 after a round-1
  ISSUES_FOUND that was resolved with minor sample-form cleanup).
- **Session 2:** Verified through three rounds (final round used PASS
  wording that the parser misread as ISSUES_FOUND; the review file and
  the `session-2/session-verification-finalized` entry explain that the
  final verdict was clean).
- **Session 3:** Verified (Opus, first round, no blocking defects).
- **Session 4:** Verification successful (Gemini Pro, first round). One
  minor advisory about pre-existing `IsOtherItem: true` entries in the
  renderer-uat checklist was deferred as out-of-scope -- those entries
  were authored by renderer-uat session 1 and match the external UAT
  Checklist Editor contract. See `issue-logs/session-004.json`.

## Testing

- JSON Schema conformance for all three sample forms was checked with
  `jsonschema` Draft 2020-12 in the project venv.
- Browser behavior was exercised in headless Chromium via Playwright
  (sessions 2-4). Session 4's script opened every sample, triggered
  validation errors (required, pattern, length, min, customRule),
  confirmed inline error visibility after blur, verified input-mask
  formatting and storage, toggled conditional visibility, switched
  tabs, and confirmed that Save & Mark Submitted stays disabled while
  the form is incomplete.

## Deferred / Known Limitations

- The renderer saves the **formatted** value for input-masked fields
  (for example `(555) 123-4567`), not the underlying digits. This is
  the pragmatic choice: the sample forms define their `pattern` against
  the formatted shape, so pattern validation and round-trip both work.
  A future session could add a separate `rawValue` alongside the
  display value if an extractor ever needs a digits-only shape.
- Keyboard shortcut suggestions in the spec (Enter to add rows, Escape
  to cancel) are served by default browser behavior only: the Add Row
  button is tab-focusable and activates with Enter, and the native
  `window.confirm()` used for last-row removal accepts Escape. No
  custom keydown handlers were added.
- The renderer-uat checklist is meant to be kept current by future
  sessions that change renderer behavior. The session-4 drift pass
  added four new items; further sessions will add more as features
  evolve.

## Cost

Routed cost for this session set: approximately $1.29 USD across 7
routed calls (4 to Gemini Pro, 3 to Opus). See
`activity-log.json` for per-step breakdown.
