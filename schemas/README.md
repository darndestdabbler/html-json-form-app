# JSON Form Schema

`schemas/form-schema.json` defines the `.form.json` contract shared by the Access extractor and the single-file renderer. It uses JSON Schema draft 2020-12 and is designed for both blank form definitions and saved work-in-progress/submitted forms.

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
| `navigation` | No | Optional left-navigation metadata for large or tabbed forms |
| `sections` | Yes | Ordered collection of form sections |

## Section Types

| `sectionType` | Shape | Purpose |
| --- | --- | --- |
| `standard` | `fields[]` | Normal grouped inputs |
| `repeating` | `fields[]`, optional `rows[]`, `minRows`, `maxRows` | Line-item or detail grids |
| `tabbed` | `tabs[]` | Multi-tab data entry |

Section IDs, tab IDs, and field IDs use kebab-case so renderer logic and extractor output stay consistent.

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
- `validation`: supports length, regex, numeric/date range, input-mask, and `customRule` / `customRuleMessage`
- `visibleWhen`: supports `equals`, `notEquals`, `in`, `notEmpty`, and `empty`

## Sample Forms

Session 1 also seeds three sample files under `renderer/samples/`:

- `simple-contact.form.json` for a compact standard form
- `expense-report.form.json` for repeating rows, conditional visibility, and cross-field rules
- `employee-onboarding.form.json` for tabbed sections and richer field variety
