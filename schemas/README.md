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
| `navigation` | No | Optional left-navigation metadata for large or tabbed forms |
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
- `validation`: supports length, regex, numeric/date range, input-mask, `customRule` / `customRuleMessage` (single rule), and `customRules` (array of `{ "rule", "message" }` pairs for multiple rules on one field — used for repeating-row range checks where each row field is validated against top-level fields in other sections)
- `visibleWhen`: supports `equals`, `notEquals`, `in`, `notEmpty`, and `empty`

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

## Sample Forms

Sample `.form.json` files live under `renderer/samples/`:

- `simple-contact.form.json` — compact standard form
- `expense-report.form.json` — repeating rows, conditional visibility, and cross-field rules
- `employee-onboarding.form.json` — tabbed sections and richer field variety
- `branded-contact.form.json` — `simple-contact` plus a `branding` block demonstrating logo, appName, instructionalText, and all three color overrides
