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
| `archivedAt` | No | ISO 8601 UTC timestamp. Written **only** by the renderer's Export-for-archive flow (see Archival below); plain Save and Print / Save as PDF never set or alter it |
| `status` | No | `blank`, `in-progress`, or `submitted` |
| `configuration` | No | Renderer-owned UI state |
| `branding` | No | Optional lightweight shell theming; see Branding below |
| `navigation` | No | Optional left-navigation metadata for large or tabbed forms |
| `accessCode` | No | Optional per-recipient access-code gate; see Access Code Gate below. The renderer also writes `accessCode.unlockedAt` (ISO 8601 UTC) into this block at the moment of successful unlock so a saved `.form.json` records when the gate was passed |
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
| `text` | `string` | Supports placeholder, pattern, length rules |
| `textarea` | `string` | Supports `rows`, length rules |
| `number` | `number` or `null` | Supports `min`, `max`, `step` |
| `date` | `YYYY-MM-DD` string or `null` | Supports `min`, `max`, custom rules |
| `time` | `HH:MM` string or `null` | Supports custom rules |
| `datetime` | `YYYY-MM-DDTHH:MM[:SS]` string or `null` | Local date-time value for `datetime-local` style controls |
| `checkbox` | `boolean` or `null` | Single yes/no toggle |
| `checkbox-group` | `string[]` | Requires `options[]` |
| `radio` | `string` or `null` | Requires `options[]` |
| `dropdown` | `string` or `null` | Requires `options[]` |
| `email` | `string` | Supports regex pattern messaging |
| `phone` | `string` | Supports `inputMask` and regex pattern |
| `currency` | `number` or `null` | Numeric entry formatted by the renderer |
| `label` | `fieldLabel` text | Static instructional/display text rendered from `fieldLabel` |

## Reusable Structures

- `options[]`: `{ "value": "...", "label": "..." }`
- `navigation.groups[]`: named jump targets with `groupId`, `groupLabel`, and a `target` object containing `sectionId`, `fieldId`, and optional `tabId`
- `validation`: supports length, regex, numeric/date range, input-mask, `customRule` / `customRuleMessage` (single rule), `customRules` (array of `{ "rule", "message" }` pairs for multiple rules on one field — used for repeating-row range checks where each row field is validated against top-level fields in other sections), and the prefilled-form operators `notIn`, `oneOfFields`, and `crossFieldEquals` described below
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
blocks `Save & Mark Submitted` until the human resolves every flag.

The flag has the following lifecycle:

| Action | Effect on the flag |
| --- | --- |
| Field receives an edit (input/change event) | Cleared on the affected field |
| Per-field "Accept" control clicked | Cleared on that field |
| Topbar "Confirm all reviewed" clicked (after the "Are you sure?" guard) | Cleared on every flagged field |
| Plain `Save` (draft) | Preserved in the saved JSON so the next open can continue the review |
| `Save & Mark Submitted` | **Purged from every field in the saved JSON.** Submission is the human certification — a downstream consumer reading a submitted form must never see leftover review flags |

The submit-block is the UX guard: `Save & Mark Submitted` is disabled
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

All branding fields are optional. The renderer applies sensible defaults for any field that is omitted and clears applied branding automatically when a new form without branding is opened.

## Archival

The optional top-level `archivedAt` field carries an ISO 8601 UTC timestamp recording when a saved `.form.json` was paired with a printed PDF through the renderer's **Export for archive** flow. The field is mutated **only** by that flow — plain `Save`, `Save & Mark Submitted`, and `Print / Save as PDF` never set, clear, or rewrite it. The honesty contract behind that separation is documented in `docs/planning/rework-proposal.md` §5f: the renderer cannot verify that a browser print dialog actually produced a saved PDF, so it does not stamp metadata on print *request*; only the explicit two-step archival opt-in records a timestamp.

Existing samples without `archivedAt` continue to load unchanged; the field is additive. The design path to a future PDF/A-2b companion CLI that reuses the same `deterministicStringify`-driven SHA-256 checksum lives in `docs/planning/pdf-archival-upgrade.md`.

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

## Sample Forms

Sample `.form.json` files live under `renderer/samples/`:

- `simple-contact.form.json` — compact standard form
- `expense-report.form.json` — repeating rows, conditional visibility, and cross-field rules
- `employee-onboarding.form.json` — tabbed sections and richer field variety
- `branded-contact.form.json` — `simple-contact` plus a `branding` block demonstrating logo, appName, instructionalText, and all three color overrides
- `access-coded-sample.form.json` — a small form with an `accessCode` block; the visible intro section stays in the open while a gated `private-details` section requires the access code
