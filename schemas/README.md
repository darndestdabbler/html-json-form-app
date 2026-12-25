# JSON Form Schema

`schemas/form-schema.json` defines the `.form.json` contract consumed
by the single-file HTML renderer in `renderer/index.html`. It uses
JSON Schema draft 2020-12 and is designed for both blank form
definitions and saved work-in-progress / submitted forms. Any
producer of `.form.json` files — an AI engine, a hand-authored
template, a future extractor — should conform to this schema.

## Top-Level Fields

| Field | Required | Notes |
| --- | --- | --- |
| `formTitle` | Yes | Display title shown by the renderer |
| `formDescription` | No | Subtitle or instructions |
| `formVersion` | No | Schema/content version for the form definition |
| `createdBy` / `createdDate` | No | Who created the form definition and when |
| `submittedBy` / `submittedDate` | No | Filled in by the renderer/user |
| `status` | No | `blank`, `in-progress`, or `submitted` |
| `configuration` | No | Renderer-owned UI state |
| `branding` | No | Optional lightweight shell theming; see Branding below |
| `footer` | No | Optional on-screen footer rendered at the bottom of the form; see Footer below |
| `favicon` | No | Optional browser-tab favicon (URL or `data:` URI) injected into `<head>` on form load; see Favicon below |
| `navigation` | No | Optional left-navigation metadata for large or tabbed forms |
| `accessCode` | No | Optional per-recipient access-code gate; see Access Code Gate below. The renderer also writes `accessCode.unlockedAt` (ISO 8601 UTC) into this block at the moment of successful unlock so a saved `.form.json` records when the gate was passed |
| `assignment` | No | What this copy was issued for, written by the host that issued it; see Assignment below |
| `sections` | Yes | Ordered collection of form sections |

## Section Types

| `sectionType` | Shape | Purpose |
| --- | --- | --- |
| `standard` | `fields[]` | Normal grouped inputs |
| `repeating` | `fields[]`, optional `rows[]`, `minRows`, `maxRows` | Line-item or detail grids |
| `tabbed` | `tabs[]` | Multi-tab data entry |

Section IDs, tab IDs, and field IDs use kebab-case so renderer
logic and any external producer stay consistent.

## Field Type Quick Reference

| `fieldType` | Stored Value | Extra Rules |
| --- | --- | --- |
| `text` | `string` | Supports placeholder, pattern, length rules, `autocomplete` |
| `textarea` | `string` | Supports `rows`, length rules |
| `number` | `number` or `null` | Supports `min`, `max`, `step` |
| `date` | `YYYY-MM-DD` string or `null` | Supports `min`, `max`, custom rules |
| `time` | `HH:MM` string or `null` | Supports custom rules |
| `datetime` | `YYYY-MM-DDTHH:MM[:SS]` string or `null` | Local date-time value for `datetime-local` style controls |
| `checkbox` | `boolean` or `null` | Single yes/no toggle |
| `checkbox-group` | `string[]` | Requires `options[]` |
| `radio` | `string` or `null` | Requires `options[]` |
| `dropdown` | `string` or `null` | Requires `options[]` |
| `email` | `string` | Supports regex pattern messaging, `autocomplete` |
| `phone` | `string` | Supports `inputMask` and regex pattern, `autocomplete` |
| `currency` | `number` or `null` | Numeric entry formatted by the renderer |
| `label` | `fieldLabel` text | Static instructional/display text rendered from `fieldLabel` |
| `html-block` | none — display-only | Renders sanitized AI-authored HTML between fields. Requires `questionHtml`; forbids `value`. Skipped by validation and the pre-fill issues panel. See AI-authored question presentation below |
| `walkthrough` | none — display-only | Shows a workflow as numbered steps, each with a title, an image or a screen recording, and an optional caption. Requires `steps`; forbids `value`. Skipped by validation and the pre-fill issues panel. See Workflow steps below |

## Input purpose — `autocomplete`

`text`, `email` and `phone` fields take an optional `autocomplete`: an HTML
autofill token list, such as `"name"`, `"given-name"`, `"family-name"`,
`"email"`, `"tel"` or `"street-address"`. The renderer puts it on the
control (in every row of a repeating section), so browsers and assistive
technology can fill it in or mark it (WCAG 2.1 SC 1.3.5).

Set it **only** on a field that asks the person filling the form in about
themselves. A field about someone else — a manager's email, an emergency
contact's phone — must leave it off, or the browser offers the person's
own details. No warning can tell the two apart, so this is the author's
call.

The schema refuses a value that is not an autofill token list. The
renderer's own field type names are not tokens: a phone field takes
`"tel"`, never `"phone"`. As in HTML, tokens are case-insensitive and
separated by any whitespace.

```json
{ "fieldId": "email", "fieldLabel": "Your email", "fieldType": "email", "autocomplete": "email" }
```

## Accessibility — what the author is responsible for

The renderer meets WCAG 2.1 AA for what it draws. What an author writes is
the author's, and the renderer says so where it can, with warnings at load
that show in the issues panel and the validation summary and never block
the form:

| What the author writes | Criterion | What tells them |
| --- | --- | --- |
| `branding.colors` | 1.4.3 | A "Brand contrast" warning for each pair below 4.5:1. |
| The `alt` of each `walkthrough` image | 1.1.1 | Schema validation: required and not empty. Whether it says what the image shows, no check can tell. |
| The `description` of each `walkthrough` recording | 1.2.1, 1.2.3 | Schema validation: required and not empty. Whether it says what happens in the recording, no check can tell. |
| Captions for a `walkthrough` recording with speech | 1.2.2 | No warning: the renderer cannot tell whether a recording has sound. |
| An image in `questionHtml`, an `html-block` or `footer.html` | 1.1.1 | An "Authored content" warning for an image with no `alt`. |
| A link in authored HTML | 2.4.4 | An "Authored content" warning for a link with no text. |
| Headings in authored HTML | 1.3.1 | An "Authored content" warning for an `h4` with no `h3` before it. |
| A field's `questionHtml` | 4.1.2, 2.4.6 | An "Authored content" warning when it has no text; the renderer shows the `fieldLabel` in its place. |
| `branding.logoAlt` | 1.1.1 | Schema validation: required whenever `logoUrl` is set. |
| `fieldLabel`, section titles and wording | 2.4.6, 3.3.2 | Schema validation requires a label; whether it describes the field is checked by hand. |
| `autocomplete` | 1.3.5 | Schema validation refuses a value that is not an autofill token list; whether the field is about the person filling in, no warning can tell (see above). |
| The form's language | 3.1.1 | No warning: the page is marked English and a form cannot yet say otherwise. |

The full record, criterion by criterion, is
[`docs/accessibility-conformance.md`](../docs/accessibility-conformance.md).

## Reusable Structures

- `options[]`: `{ "value": "...", "label": "..." }`
- `navigation.groups[]`: named jump targets with `groupId`, `groupLabel`, and a `target` object containing `sectionId`, `fieldId`, and optional `tabId`
- `validation`: supports length, regex, numeric/date range, input-mask, `customRule` / `customRuleMessage` (single rule), `customRules` (array of `{ "rule", "message" }` pairs for multiple rules on one field — used for repeating-row range checks where each row field is validated against top-level fields in other sections), and the prefilled-form operators `notIn`, `oneOfFields`, and `crossFieldEquals` described below
- `validation` on a `richtext` field: `required`, the length rules and `pattern` look at the text without its markup. Numeric character references and `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;` and `&nbsp;` are decoded first, which covers what the rich-text editor writes; any other named entity in a pre-filled value, such as `&copy;`, is counted as written (six characters)
- `visibleWhen`: supports `equals`, `notEquals`, `in`, `notEmpty`, and `empty`

## Prefilled-form validation operators

Forms arriving prefilled by an AI engine commonly violate three constraints
that the renderer needs to surface immediately. These operators live alongside
the existing `validation` keys and are surfaced through the pre-fill issues
panel on every form load.

| Operator | Shape | Fails when | Default message | Optional override |
| --- | --- | --- | --- | --- |
| `notIn` | array of literals (string, number, or boolean) | the field's value matches any element of the list (string-comparison) | `"This value is not allowed."` | `notInMessage` |
| `oneOfFields` | array of sibling `fieldId` strings | the field's value does not match the current value of at least one named sibling field | `"Value must match one of the related fields."` | `oneOfFieldsMessage` |
| `crossFieldEquals` | a single sibling `fieldId` string | the field's value does not equal the current value of the named sibling field | `"Value must match the related field."` | `crossFieldEqualsMessage` |

Examples:

```jsonc
// notIn — reject placeholder values an AI engine might emit
"validation": {
  "notIn": ["unknown", "tbd", "n/a"],
  "notInMessage": "Replace placeholder text with a real value."
}

// oneOfFields — the chosen approver must be one of the listed managers
"validation": {
  "oneOfFields": ["primary-manager", "backup-manager"],
  "oneOfFieldsMessage": "Approver must be one of the named managers."
}

// crossFieldEquals — a confirmation field must match the original
"validation": {
  "crossFieldEquals": "primary-email",
  "crossFieldEqualsMessage": "Confirmation email must match the address entered above."
}
```

Comparison is string-based after coercion (`String(left) === String(right)`),
matching the existing `customRule` equality semantics. Empty values on either
side are treated as "no comparison" and the rule passes. The renderer
revalidates every field on every input change, so cross-field constraints
clear automatically the moment the referenced field is corrected.

## AI-suggested values — `requiresHumanReview`

Forms arriving prefilled by an AI engine often need a deliberate human
confirmation pass before the data can be trusted downstream. Any field
in the schema may carry an optional `requiresHumanReview` boolean
(default `false`) on the field definition. When set on a populated
field, the renderer surfaces it as *AI-suggested, please confirm* and
blocks `Mark Feedback as Complete` until the human resolves every flag.

The flag has the following lifecycle:

| Action | Effect on the flag |
| --- | --- |
| Field receives an edit (input/change event) | Cleared on the affected field |
| Per-field "Accept" control clicked | Cleared on that field |
| Topbar "Confirm all reviewed" clicked (after the "Are you sure?" guard) | Cleared on every flagged field |
| Plain `Save` (draft) | Preserved in the saved JSON so the next open can continue the review |
| `Mark Feedback as Complete` | **Purged from every field in the saved JSON.** Submission is the human certification — a downstream consumer reading a submitted form must never see leftover review flags |

The submit-block is the UX guard: `Mark Feedback as Complete` is disabled
while any flag remains, and the topbar review badge reports the
remaining count as the block reason. The purge transformation is the
defensive data-integrity backup that runs on the submit code path
regardless — in a well-behaved flow it strips nothing because the
block already required every flag to be cleared first, but the purge
is the contract enforcement.

```jsonc
{
  "fieldId": "applicant-email",
  "fieldLabel": "Applicant Email",
  "fieldType": "email",
  "required": true,
  "requiresHumanReview": true,
  "value": "alex@example.com"
}
```

The flag lives on field definitions only; it does not apply per row in
repeating sections. A repeating-section field with
`requiresHumanReview: true` flags the column as a whole, and clearing
it confirms every existing row value for that column at once.

## Follow-ups — `followUp`

When an AI reads a saved form and wants the person to come back to a
field, it writes a `followUp` on that field and hands the file back.
`followUp` is an optional object on any field that takes an answer:

| Property | Type | Written by | Meaning |
| --- | --- | --- | --- |
| `note` | non-empty `string` (required) | the AI | Why the person should revisit the field. Plain text, shown as typed |
| `addressed` | `boolean` (optional, absent means `false`) | the renderer | Whether the person has dealt with it |

The renderer shows the note on the field as **Follow-up:** *note* with
a **No change needed** button while it is open, and as **Addressed:**
*note* with a **Reopen** button once it is addressed. The two lead-ins
differ so a browser search for "Follow-up:" finds only the open ones.

| Action | Effect on `followUp` |
| --- | --- |
| Field receives an edit (input/change event) | `addressed` set to `true` |
| **No change needed** clicked | `addressed` set to `true` |
| **Reopen** clicked | `addressed` set back to `false` |
| Plain `Save` (draft) | Written as it stands, `note` and `addressed` |
| `Mark Feedback as Complete` | Written as it stands. **Not purged**: the AI reads it on the next round |

```jsonc
{
  "fieldId": "service-summary",
  "fieldLabel": "What will you supply?",
  "fieldType": "textarea",
  "value": "Office paper, toner and regional delivery.",
  "followUp": {
    "note": "Which regions? Name them so we can check coverage."
  }
}
```

How it differs from `requiresHumanReview`:

- `requiresHumanReview` means "I filled this in, check my value". It
  applies to a populated field, carries no reason, blocks **Mark
  Feedback as Complete**, and is purged on completion.
- `followUp` means "come back to this one, and here is why". It may sit
  on a blank optional field, carries the reason in `note`, **never
  blocks** completion, and is kept on completion so the AI can see which
  follow-ups the person addressed and which were left open. Open
  follow-ups are counted in the validation summary ("N follow-ups still
  open.") and in the navigation's **Needs attention** counts, not in
  `renderer.validationBlocked`.

The note is plain text: it is written with `textContent`, never through
the HTML sanitizer, so markup in it shows as typed. Use `questionHtml`
for formatted question text.

Like `requiresHumanReview`, `followUp` lives on the field definition,
so in a repeating section it covers the column as a whole: it is
addressed once, by an edit in any row or by any row's button, and
counted once. A `followUp` on a `label` or `html-block` field is
ignored.

## AI-authored question presentation — `questionHtml` and `html-block`

Forms arriving from an AI engine that prefilled a `.form.json` may also tailor each field's *question framing* — embed a definition, link a citation, show an example with `<code>`, or surface a small `<table>` of reference values. Two additive surfaces let the schema carry that AI-authored presentation, both gated by the same renderer-side sanitizer.

### Security model

> The renderer trusts the schema author, not the schema-provided HTML.

A compromised schema source is out of scope; an AI engine emitting a `<script>` payload through a benign schema author is in scope. Every path that surfaces schema-supplied HTML goes through the renderer's `sanitizeAndAppend` helper, which calls `DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true })` and appends the returned fragment via `appendChild`. The renderer never assigns `innerHTML` from schema content, and there is no "trusted source" bypass. The JSON schema can only validate the *shape* of these fields (string, non-empty); the runtime sanitization is the security boundary.

### `questionHtml` — per-field question framing

Any field may carry an optional `questionHtml` (non-empty string) property. When present, the renderer:

- Replaces the standard `fieldLabel` + `helpText` rendering for that field's question text with the sanitized `questionHtml` host element. The host carries the existing `field-label` CSS class so visual treatment matches non-HTML labels.
- Leaves the input control unchanged (still typed `text`, `number`, `dropdown`, etc.) so structured data capture is preserved.
- Still requires `fieldLabel` as the plain-text fallback. The renderer applies it as `aria-label` on the focusable control so screen readers and the accessibility tree pick up the plain text rather than the rendered HTML. `fieldLabel` is also what the validation summary and the pre-fill issues panel list.

```jsonc
{
  "fieldId": "preferred-contact-channel",
  "fieldLabel": "Preferred contact channel",
  "fieldType": "dropdown",
  "questionHtml": "<p>Pick the patient's preferred <strong>contact channel</strong> (see <a href=\"https://example.org/policy\">contact policy</a>).</p>",
  "options": [
    { "value": "phone", "label": "Phone" },
    { "value": "email", "label": "Email" }
  ]
}
```

### `html-block` — display-only HTML between fields

The new `html-block` field type carries no value. It is intended for transitional or instructional content larger than a label — a paragraph of context, a small reference table, a code example — between fields. It requires both `fieldLabel` (for the validation summary / nav surface plain-text listing) and `questionHtml` (the sanitized HTML to render).

`html-block` fields:

- Are skipped by validation (no value to validate).
- Are skipped by the pre-fill issues panel (no field to flag).
- Are still listed for navigation targeting by `fieldId` so the schema can address them.
- Forbid every property the typed field types carry (`value`, `defaultValue`, `validation`, `options`, `placeholder`, `helpText`, …) — they are display-only.

Distinct from the existing `label` field type, which is plain text only.

```jsonc
{
  "fieldId": "income-instructions",
  "fieldLabel": "Income reporting instructions",
  "fieldType": "html-block",
  "questionHtml": "<p>Report each income source separately. The table below lists the codes the agency expects.</p><table><thead><tr><th>Source</th><th>Code</th></tr></thead><tbody><tr><td>Wages</td><td><code>W</code></td></tr><tr><td>Self-employment</td><td><code>SE</code></td></tr></tbody></table>"
}
```

### Allowlist baseline

The sanitizer's allowlist starts from the proposal §5a baseline and is the single source of truth in the renderer (`SANITIZER_ALLOWED`). Anything outside it is stripped:

```
p br ul ol li strong em code pre a[href] span[class]
div[class] table thead tbody tr th td blockquote h3 h4 hr
img[src, alt, width, height] mark del ins
```

- All `style` attributes are blocked. To call text out, use the supported tags and classes, each named for what it means rather than how it looks:
  - `<strong>`, `<em>`, `<code>`, `<pre>` for bold, emphasis and code, as before.
  - `<mark>` to highlight text.
  - `<del>` and `<ins>` for removed and added text; a modification is the pair, `<del>` followed by `<ins>`. Their `cite` and `datetime` attributes are stripped.
  - `class="important"` for important text (bold, in the form's danger colour).
  - `class="muted"` for secondary text.

  Every other class the renderer uses, such as `required-badge`, is internal and may change without notice. See `docs/form-author-guide.md` → *Calling text out* for examples.
- `<script>`, event-handler attributes (`onclick=`, `onerror=`, …), `javascript:` URIs in `href`, and `data:` URIs in `href` are blocked.
- `<img>` is allowed for AI-emitted illustrations, restricted to `src`, `alt`, `width`, and `height`. `srcset` and tracking-pixel-friendly attributes are blocked.
- The renderer collects DOMPurify's per-call `removed` array and emits a `console.warn` when the dev flag (`?dev=1`) is on, so AI-engine flagrant emissions are visible to authors during testing. Off by default; never surfaced to end users.

Future allowlist changes go through a new session set and re-run the mutation-XSS regression tests.

## Workflow steps — `walkthrough`

A `walkthrough` shows a workflow as a series of images or screen recordings, so a person can say whether the flow is right: mockups before the work starts, or screenshots after it. Put the questions about it in the fields that follow.

```json
{
  "fieldId": "request-flow",
  "fieldLabel": "Approving a request",
  "fieldType": "walkthrough",
  "steps": [
    {
      "stepId": "open-list",
      "title": "Open the list of requests",
      "image": {
        "src": "https://example.com/mockups/list.png",
        "alt": "A list of three requests, the newest first, each with an Open button.",
        "sha256": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"
      },
      "caption": "Requests waiting longer than two days are marked."
    }
  ]
}
```

| Property | Required | Meaning |
| --- | --- | --- |
| `steps` | yes | At least one step, in the order they are shown. The renderer numbers them. |
| `stepId` | yes | Names the step: lower case letters, digits and hyphens, used once in the field. |
| `title` | yes | Plain text beside the step number. |
| `image` | one of the two | The step's image. A step has exactly one of `image` and `video`. |
| `video` | one of the two | The step's screen recording; see [A step that is a recording](#a-step-that-is-a-recording--video). |
| `image.src` | yes | Where the image is; see below. |
| `image.alt` | yes | What the image shows. Never empty: a step's image is never decoration. |
| `image.sha256` | no | SHA-256 of the image's bytes, as 64 lower case hexadecimal digits. The renderer does not check it. |
| `caption` | no | Plain text under the image or recording. |

`visible` and `visibleWhen` work as on other fields. No other property is allowed at any level.

**The three kinds of image `src`.** The renderer loads nothing else.

| `src` | Example | Use it when |
| --- | --- | --- |
| An `https:` address | `https://example.com/list.png` | The image is hosted where the person can reach it. |
| A `data:` address of a PNG, JPEG, GIF or WebP image | `data:image/png;base64,…` | The form must carry its images, such as a file sent by email. |
| A relative address | `samples/media/expense-1-open.png` | The image is served beside the renderer. |

A relative address is resolved against the renderer's page, **not** against the form file: a browser gives a page no way to read the files beside one it was handed. A form opened from a folder therefore carries its images as `data:` or `https:`.

Where an `src` is of another kind, or its image fails to load, the step shows `alt` and a message, and the rest of the form works.

- **Everything is data.** Titles, captions and `alt` are shown as plain text; markup in them is not interpreted. The HTML sanitizer is not involved.
- **The field is kept as it was written** when the form is saved, completed or submitted to a host. With `sha256` set, a host that signs a response has on record which image the person was shown.
- **A repeated `stepId` passes a JSON Schema validator**, because JSON Schema has no keyword for that rule. Check it yourself when you write or accept a form; `tests/utils/schema-validator.js` shows how.

The person can also look through the steps in a slide show, opened from any step's image or from **View as slide show**.

### A step that is a recording — `video`

Where movement matters, a step may have a `video` in place of its `image`:

```json
{
  "stepId": "approve",
  "title": "Approve a request",
  "video": {
    "src": "https://example.com/recordings/approve.webm",
    "contentType": "video/webm",
    "description": "1. The manager opens the first request.\n2. The manager clicks Approve, and the request leaves the list.",
    "poster": {
      "src": "https://example.com/recordings/approve.png",
      "alt": "The first request, open, with an Approve and a Decline button."
    },
    "captions": { "src": "https://example.com/recordings/approve.vtt", "language": "en" }
  }
}
```

| Property | Required | Meaning |
| --- | --- | --- |
| `video.src` | yes | Where the recording is: an `https:` address, or one relative to the renderer's page. **Never `data:`**: a recording is not carried inside the form file. |
| `video.contentType` | yes | `"video/mp4"` or `"video/webm"`. |
| `video.description` | yes | What the recording shows, step by step, in plain text. Line breaks are kept. |
| `video.poster` | yes | The image shown until the recording plays, and in print. It has the properties of `image`. |
| `video.sha256` | no | SHA-256 of the recording's bytes, as for an image. The renderer does not check it. |
| `video.captions` | no | Captions for what is said: `src`, the address of a WebVTT file (`https:` or relative), and `language`, a language tag such as `"en"` or `"pt-BR"`. Both are required. |

- **The description is the recording's text alternative.** It is always shown under the recording, and is what a person has who cannot see or play it, or who reads a printed or offline copy. Write what happens and in what order, not only what the recording is about.
- **The page shows the poster with a play mark**; the recording plays in the slide show, with the browser's own controls, and never starts by itself. The slide show's **Play** stops at it until the person moves on, and leaving the step pauses it.
- **In print**, the step has its poster, its description and the recording's address.
- **Where the `src` is of another kind, or the recording fails to load**, the step shows the poster, the description and a message.
- **Captions on another site** than the renderer load only if the servers of both the captions and the recording allow the renderer's page to read them (CORS). Without that leave the browser refuses the recording as well, so open the form and play it before you send it.
- **There is no player from another site.** A page on a video site is not a recording. Put its address in the caption, which shows it as plain text.

### Questions about one step — `aboutStep`

Any field that takes an answer may say which step it is about:

```json
{
  "fieldId": "sort-order",
  "fieldLabel": "Is newest first the right order?",
  "fieldType": "radio",
  "aboutStep": { "fieldId": "request-flow", "stepId": "open-list" },
  "options": [
    { "value": "yes", "label": "Yes" },
    { "value": "no", "label": "No" }
  ]
}
```

| Property | Required | Meaning |
| --- | --- | --- |
| `aboutStep.fieldId` | yes | The `fieldId` of a `walkthrough` in the form. |
| `aboutStep.stepId` | yes | The `stepId` of one of its steps. |

The renderer shows a button beside the question, such as **See step 1: Open the list of requests**, that opens the slide show at that step. In print the same words stay beside the question.

- **A reference that names no such field or step shows no button**, and the form still opens. JSON Schema cannot check the reference, so check it yourself when you write a form.
- **No button shows while its walkthrough does not**: while `visible` or `visibleWhen` hides it, or while its section waits for an access code.
- It has no part in validation, and is kept as it was written when the form is saved or submitted.

## Branding

The optional top-level `branding` object lets a form definition lightly customize the renderer shell without requiring a build step or custom CSS. It is intentionally limited to avoid committing the renderer to a full theming system.

| Property | Type | Effect |
| --- | --- | --- |
| `logoUrl` | `string` | URL, relative path, or data URI for a logo image shown in the topbar |
| `logoAlt` | `string` | Accessible alt text for the logo; required when `logoUrl` is set |
| `appName` | `string` | Replaces the default "Form Workspace" label in the topbar |
| `instructionalText` | `string` | Custom framing shown in the canvas header alongside the form title |
| `colors.primary` | `string` (CSS color) | Overrides the accent color used for buttons and active navigation |
| `colors.surface` | `string` (CSS color) | Overrides the topbar background color |
| `colors.onSurface` | `string` (CSS color) | Overrides the topbar application-name text color |
| `colors.secondary` | `string` (CSS color) | Sets the renderer's `--secondary` color token and is checked for contrast against the surface color. No built-in control uses the secondary treatment today. When omitted, the renderer's built-in secondary token applies |
| `colors.danger` | `string` (CSS color) | Overrides the color used for required-field markers (the asterisk) and invalid-field treatments (error text, invalid borders). When omitted, the renderer's built-in danger color (`#b91c1c`) applies |

All branding fields are optional. The renderer applies sensible defaults for any field that is omitted and clears applied branding automatically when a new form without branding is opened.

### Brand-color contrast

Any brand-supplied color combination is expected to clear WCAG 2.1 AA contrast against the declared text colors (3:1 for large text, 4.5:1 for normal text). When a combination fails, the renderer surfaces a warning entry in the validation summary and the pre-fill issues panel naming the failing pair and the measured ratio. Warnings are non-blocking — the schema author chose the palette, and the renderer reports the consequence without proposing a fix. The runtime check itself ships in the `controls-and-branding-polish` session 3 work; this README entry states the expectation now so authors writing branded forms today understand the constraint.

## Footer

The optional top-level `footer` object renders a footer at the bottom of the form on screen, distinct from the print-stylesheet provenance footer described in `docs/planning/rework-proposal.md` §5f (both can coexist; the on-screen branding footer is hidden under `@media print`).

| Property | Type | Notes |
| --- | --- | --- |
| `text` | `string` | Plain-text footer content |
| `html` | `string` | HTML footer content, sanitized through the renderer's shared `sanitizeAndAppend` helper (same allowlist as `questionHtml` / `html-block`) |

At least one of `text` or `html` must be present. When both are set, `footer.html` is the rendered output and `footer.text` is applied as the `<footer>` element's `aria-label`, giving screen readers a concise plain-text accessible name while sighted users see the formatted HTML. When only `footer.text` is set, plain text is rendered. When neither is set, the footer element stays hidden. The footer is `<footer role="contentinfo">` so assistive tech recognizes it.

## Favicon

The optional top-level `favicon` field accepts an absolute URL, a relative path, or a `data:` URI. When set, the renderer injects (or replaces) a `<link rel="icon" href="…">` in `<head>` on form load. On schema switch (loading a different form mid-session), any prior favicon link is removed before the new one is inserted — never appended alongside. When omitted, no favicon is set and the host page's default applies. `data:` URIs are accepted for favicons specifically because the renderer's single-file delivery target precludes loading external assets in some deployments.

## Archival

Printing the page from the browser (Ctrl+P, including to PDF) uses the renderer's print stylesheet: toolbars and navigation are hidden, and a printed footer carries the form title, the submitted-by name when set, a deterministic SHA-256 checksum of the form's state, and the render time. Printing writes nothing into the form JSON: the renderer cannot verify that a print dialog produced a saved PDF, so it records no metadata on print. The design path to a future PDF/A-2b companion CLI that reuses the same `deterministicStringify`-driven SHA-256 checksum lives in `docs/planning/pdf-archival-upgrade.md`.

## Access Code Gate

The optional top-level `accessCode` object enables a per-recipient unlock gate. A form author generates a GUID (or any other shared secret), hashes it with SHA-256, and embeds the hex digest in `accessCode.hash`. The unhashed value travels to the recipient by email or another side channel; the recipient either clicks a `?code=<value>` link or pastes the value into the unlock prompt. The renderer hashes the supplied value via Web Crypto, compares it against `hash` with a constant-time helper, and reveals `lockedSections` on match.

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

| Property | Type | Notes |
| --- | --- | --- |
| `hashAlgorithm` | `string` | Currently always `"SHA-256"`. Enumerated so future algorithm additions are explicit |
| `hash` | `string` | Lowercase hex SHA-256 digest of the unhashed code (64 hex characters) |
| `unlockMessage` | `string` | Human-readable prompt shown above the unlock input |
| `lockedSections` | `string[]` | Section IDs to gate. The literal value `["all"]` gates the entire form; otherwise only the listed sections are gated and any section outside the list renders normally before unlock |
| `unlockedAt` | `string` (ISO 8601 UTC) | Written by the renderer at the moment of successful unlock. Absent on a never-unlocked form. Carries only a timestamp — no token fingerprint, no hash echo, no claim that the timestamp can attribute a submission to any specific person |

`accessCode` is additive: existing `.form.json` files without it load with no unlock prompt and no behavior change. All four schema-defined fields (`hashAlgorithm`, `hash`, `unlockMessage`, `lockedSections`) are required when the block is present; `unlockedAt` is optional and written by the renderer rather than the form author.

## Assignment

The optional top-level `assignment` object says what a copy of a form was issued for, so that a downloaded or offline copy still says where it came from. The host that issues the form to a person writes it. A form author, human or AI, leaves it out.

```json
{
  "assignment": {
    "projectId": 3,
    "assignmentId": 41,
    "formId": 7,
    "formVersion": 2,
    "issuedTo": "Avery Stone"
  }
}
```

| Property | Type | Notes |
| --- | --- | --- |
| `projectId` | `integer`, at least 1 | The host's id for the project |
| `assignmentId` | `integer`, at least 1 | The host's id for the assignment |
| `formId` | `integer`, at least 1 | The host's id for the form |
| `formVersion` | `integer`, at least 1 | The host's version number for the form. Separate from the top-level `formVersion`, which is a string the form's author writes |
| `issuedTo` | `string`, not empty | Name of the person the copy was issued to |

All five are required when the block is present, and no other property is allowed.

**The block is information, never authority.** Anyone holding the file can edit it, so a host decides what a person may do from its own records, not from this block.

The renderer does not show the block. It keeps it unchanged in saved files and in the data it sends to an embedding host. When a host restores a draft, the block comes from the form definition the host sends, not from the draft.

## Sample Forms

Sample `.form.json` files live under `renderer/samples/`:

- `simple-contact.form.json` — compact standard form
- `expense-report.form.json` — repeating rows, conditional visibility, and cross-field rules
- `employee-onboarding.form.json` — tabbed sections and richer field variety
- `branded-contact.form.json` — `simple-contact` plus a `branding` block demonstrating logo, appName, instructionalText, and all three color overrides
- `access-coded-sample.form.json` — a small form with an `accessCode` block; the visible intro section stays in the open while a gated `private-details` section requires the access code
- `ai-question-html.form.json` — benign demonstration of `questionHtml` on typed fields and a standalone `html-block` between fields
- `follow-up-review.form.json` — a second-round form: open and addressed `followUp`s (one in a tab that is not the first, one on a blank optional field), a `requiresHumanReview` value, and navigation whose counts and **Needs attention** filter show what is left
- `walkthrough.form.json` — a `walkthrough` of four images and a screen recording, with its files in `renderer/samples/media/` named by relative address, a question about the whole flow after them, and a question about each of two steps (`aboutStep`)
- `xss-regression.form.json` — deliberately malicious sample for regression testing; surfaces `<script>`, `onerror=`, `javascript:` URIs, and a mutation-XSS template-parsing payload that the sanitizer must strip

Every sample is validated against this schema by `tests/schema.spec.js`, which runs under `npm test`. The spec reads the list of samples from `renderer/samples/`, so a new `*.form.json` file there is checked without editing the spec. It compiles the schema with Ajv in strict mode and leaves `format` unchecked (draft 2020-12 treats it as an annotation); the `pattern`s carry those checks.
