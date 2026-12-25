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

Supported: current releases of **Chrome, Edge, Firefox and Safari**. All
four do everything the renderer offers; the one difference is how a file
is opened and saved.

| Browser | Open | Save |
| --- | --- | --- |
| Chrome, Edge | File System Access API: the file is opened in place | Writes back to the same file |
| Firefox, Safari | A file picker | Downloads a new `.form.json` file |

Firefox and Safari have no File System Access API, so there the renderer
falls back to a file picker and a download, by design.

The test suite runs in three engines: Chromium (which speaks for Chrome
and Edge), Firefox and WebKit. WebKit is Safari's engine, not Safari
itself, and on CI it is the Linux build; the manual checklist in
[`docs/accessibility-conformance.md`](../docs/accessibility-conformance.md)
adds a pass in real Safari. Older browser releases are not supported.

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
   form still has errors, empty required fields, or a repeating section
   outside its `minRows` or `maxRows`.

## What the Renderer Supports

- Standard, repeating, and tabbed sections.
- Field types: `text`, `textarea`, `number`, `currency`, `date`, `time`,
  `datetime`, `email`, `phone`, `checkbox`, `checkbox-group`, `radio`,
  `dropdown`, and static `label`.
- `walkthrough`: a workflow shown as numbered steps, each with a title, an
  image and a caption, on screen and in print. A step's image, or **View as
  slide show**, opens the steps in a slide show over the page: Previous and
  Next, or the Left, Right, Home and End keys; **Play**, which moves on every
  5 seconds and never starts by itself; **Full screen**; and Close, or
  Escape. A question with `aboutStep` has a button that opens it at that
  step. A step may be a screen recording in place of an image: the page shows
  its poster and its description, and the slide show plays it with the
  browser's own controls. It never starts by itself, **Play** stops at it
  until the person moves on, and leaving the step pauses it. While the
  recording has focus, the arrow, Home and End keys are its own. Print has
  the poster, the description and the recording's address.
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

## Full Screen In An Embedded Renderer

A page that shows the renderer in a frame from another origin must let it
fill the screen:

```html
<iframe src="https://forms.example.com/index.html?embedded=1" allow="fullscreen"></iframe>
```

Without `allow="fullscreen"`, or in a browser that does not let a page fill
the screen (Safari on an iPhone), the slide show has no **Full screen**
button. It still covers the renderer's window, and everything else in it
works.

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

## The validation core

The form rules live in one script inside `index.html` that uses nothing
from the browser, so a server can run the same rules the page does. The
renderer calls it too; there is no second copy.

**Taking it out.** The core is the text between these two lines, each of
which appears exactly once in the file:

```text
// BEGIN validation core
// END validation core
```

That text is a complete script. It uses only the ECMAScript language and
its built-in objects: no `window`, `document`, `DOMParser`, `Intl`,
`console`, timers or current time. It defines one global,
`validationCore`.

**Calling it.**

```js
const { errors, hiddenFields } = validationCore.validateForm(formData, lockedSectionIds);
```

`formData` is a parsed `.form.json` document; the call does not change it.
`lockedSectionIds` is optional: an array of section ids to leave out.

- `errors` is in form order, a section's row-limit error after its rows,
  and is empty when the form is valid. Each error is
  `{ sectionId, tabId, rowIndex, fieldId, kind, message }`.
- `hiddenFields` lists each field that `visible` or `visibleWhen` hides,
  as `{ sectionId, tabId, rowIndex, fieldId }`. A hidden field has no
  errors.

`tabId`, `rowIndex` (counted from 0) and `fieldId` are `null` where they
do not apply. `kind` is one of:

| `kind` | Meaning |
| --- | --- |
| `required` | A required field is empty |
| `invalid` | A value breaks one of the field's `validation` rules |
| `below-min` | A repeating section has fewer rows than `minRows`; `fieldId` is `null` |
| `above-max` | A repeating section has more rows than `maxRows`; `fieldId` is `null` |

**On a server.**

- Validate against your own copy of the form. A submitted file carries its
  rules with it, and they can be edited: take the values from the
  submission and the rules from the definition you hold.
- Pass no locked sections. The access code is not a security boundary, and
  a file's word on what was locked cannot be trusted. A form whose locked
  sections still have required fields empty is then refused, although the
  renderer, which names the sections still behind the code, lets it
  through.
- The core checks the form's rules, not the shape of the file or whether a
  value is one of a field's `options`. Check the shape against
  `schemas/form-schema.json` first; the call throws on a document with no
  `sections` array.
- An unconfirmed `requiresHumanReview` is not an error here. It blocks
  submission in the renderer only, which removes the flags from what it
  submits.

The two marker lines, `validateForm` and its result are a contract with
other repositories. `validationCore` has other members for the renderer's
own use, and they may change without notice.

## Testing

End-to-end tests live in `tests/` and run under Playwright
(`npx playwright test` from the repo root), in Chromium, Firefox and
WebKit. Manual smoke-testing is useful in addition: open each sample form
in a supported browser, fill in
every field, trigger validation errors, save, and reopen to confirm
the JSON round-trips cleanly.
