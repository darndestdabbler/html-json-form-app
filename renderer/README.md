# renderer/

Single-file HTML application that opens, renders, edits, validates, and
saves `.form.json` files. Zero install, zero dependencies, zero backend —
everything runs client-side.

## Contents

- `index.html` — the renderer. All HTML, CSS, and JavaScript live in this
  one file.
- `samples/` — example `.form.json` documents that exercise every
  supported schema feature.

## Browser Requirements

- **Chrome or Edge (recent versions)** for the full experience. These
  browsers implement the File System Access API so Open and Save round-trip
  directly against the original file.
- Other modern browsers still work: Open uses a file picker and Save
  downloads a fresh JSON file.

## Usage

1. Serve the folder (optional but recommended for sample links to work):

   ```bash
   python -m http.server 8765
   ```

2. Open the renderer:

   ```text
   http://127.0.0.1:8765/renderer/index.html
   ```

3. Click **Open Form** and choose a `.form.json` file — or append
   `?sample=samples/simple-contact.form.json` to preload one of the
   included samples.

4. Fill out the form. Status flips to **In Progress** on the first edit.
   Errors and missing required fields appear inline as you tab between
   controls; the bottom summary bar tracks remaining work.

5. Click **Save** at any time to write your progress back into the JSON
   file. Click **Mark Feedback as Complete** to lock in the final copy —
   the renderer will scroll you to the first unresolved problem if the
   form still has errors or empty required fields.

## What the Renderer Supports

- Standard, repeating, and tabbed sections.
- Field types: `text`, `textarea`, `number`, `currency`, `date`, `time`,
  `datetime`, `email`, `phone`, `checkbox`, `checkbox-group`, `radio`,
  `dropdown`, and static `label`.
- Validation: `required`, `minLength`/`maxLength`, `pattern`,
  `min`/`max`/`step`, `inputMask` for text and phone fields, and simple
  cross-field `customRule` expressions.
- Conditional visibility via `visibleWhen`.
- Optional left-panel navigation with tab and repeating-row targeting.
  Each entry shows how many of its fields still need attention (required
  and empty, failing validation, an unconfirmed `requiresHumanReview`, or
  an open `followUp`), and **All** / **Needs attention (N)** buttons — in
  the pane, and beside **Jump to Section** on narrow screens — narrow the
  list to the entries with something left. The filter is view state: it
  is not saved, and every load starts on **All**.
- Follow-ups: a field's `followUp.note` shows on the field as
  "Follow-up: …" with a **No change needed** button; editing the field or
  clicking the button marks it addressed ("Addressed: …", with
  **Reopen**). `followUp` is saved as it stands on **Save** and on **Mark
  Feedback as Complete**, never blocks completion, and is counted in the
  validation summary.
- Keyboard and screen-reader friendly: form controls have real labels,
  required fields announce via `aria-required`, invalid fields announce
  via `aria-invalid`, error text is linked through `aria-describedby`,
  and the validation summary lives in an `aria-live` region.
- Input purpose: a `text`, `email` or `phone` field's optional
  `autocomplete` (an HTML autofill token such as `"name"` or `"email"`)
  is set on its control, in every repeating row too, for fields that ask
  the person filling in about themselves (WCAG 2.1 SC 1.3.5).
- Load-time accessibility warnings, non-blocking, in the issues panel and
  validation summary: brand colour pairs below 4.5:1, and in authored HTML
  an image with no `alt`, a link with no text, or an `h4` with no `h3`
  before it. See `docs/accessibility-conformance.md`.
- Print-friendly layout: toolbars and navigation are hidden, all tab
  panels print so reviewers see every value on paper.

## Input Mask Behavior

`validation.inputMask` uses `#` for digits, `A` for letters, and `*` for
any character. The mask is applied on every keystroke and the formatted
value is stored in the JSON (so it round-trips intact on reopen). Pair an
input mask with a matching `pattern` for strict validation.

## Custom Rule Syntax

`validation.customRule` accepts two shapes:

```text
field:<fieldId> <op> field:<fieldId>
field:<fieldId> <op> <literal>
```

Supported operators: `<`, `<=`, `>`, `>=`, `==`, `!=`. Numeric literals
are parsed as numbers; quoted strings are compared as strings; `true` and
`false` become booleans. Rules are skipped when either side is empty so
the user gets a chance to fill in the form.

## Testing

End-to-end tests live in `tests/` and run under Playwright
(`npx playwright test` from the repo root). Manual smoke-testing is
useful in addition: open each sample form in Chrome or Edge, fill in
every field, trigger validation errors, save, and reopen to confirm
the JSON round-trips cleanly.
