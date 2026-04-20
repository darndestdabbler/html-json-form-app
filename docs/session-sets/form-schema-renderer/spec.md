# JSON Form Schema & HTML Renderer Spec

> **Purpose:** Design the JSON form schema and build a single-file HTML application that renders, validates, and captures form submissions from `.form.json` files.
> **Created:** 2026-04-14
> **Session Set:** `docs/session-sets/form-schema-renderer/`
> **Prerequisite:** Session set `solution-setup` complete (solution structure exists, placeholder files in place)
> **Workflow:** Claude Code implements per session → Cross-provider verification each session

---

## Project Overview

This session set produces two artifacts:

1. **`schemas/form-schema.json`** — a JSON Schema document that defines the structure of `.form.json` files. This schema is the contract between the Access Extractor (which produces `.form.json` files) and the HTML Renderer (which consumes them). It is also independently useful — a person can hand-author a `.form.json` without ever touching Access.

2. **`renderer/index.html`** — a zero-install, single-file HTML application that opens a `.form.json` file, renders a complete interactive form, validates user input, and allows the user to save the completed form as JSON (for email attachment or file submission).

The renderer is modeled after the existing [UAT Checklist Editor](https://github.com/darndestdabbler/uat-checklist-editor) — same philosophy of zero dependencies, File System Access API for open/save, and everything running client-side.

---

## JSON Form Schema Design

### Top-Level Structure

```json
{
  "formTitle": "Expense Report",
  "formDescription": "Monthly employee expense report submission",
  "formVersion": "1.0",
  "createdBy": "AccessFormJson.Extractor",
  "createdDate": "2026-04-14T12:00:00Z",
  "submittedBy": "",
  "submittedDate": "",
  "status": "blank",
  "configuration": {},
  "navigation": {},
  "sections": [ ... ]
}
```

| Field | Required | Description |
|-------|----------|-------------|
| `formTitle` | Yes | Display title for the form |
| `formDescription` | No | Subtitle or instructions shown below the title |
| `formVersion` | No | Version identifier for the form definition |
| `createdBy` | No | Tool or person that created the form definition |
| `createdDate` | No | When the form definition was created |
| `submittedBy` | No | Name of the person who filled out the form (entered by user) |
| `submittedDate` | No | Auto-populated when the form is saved with data |
| `status` | No | `blank`, `in-progress`, `submitted` — managed by the renderer |
| `configuration` | No | Renderer UI state (column widths, etc.). Managed automatically |
| `navigation` | No | Optional left-panel navigation metadata for large forms |
| `sections` | Yes | Array of section objects containing the form fields |

### Navigation Structure

Large forms can optionally define a left-panel navigation model. The renderer uses this to display named groups and subgroups that jump the user to the first input in that group.

```json
{
  "navigation": {
    "navigationTitle": "Form Navigation",
    "groups": [
      {
        "groupId": "employee-info",
        "groupLabel": "Employee Information",
        "target": {
          "sectionId": "employee-info",
          "fieldId": "employee-name"
        }
      },
      {
        "groupId": "details-tabs",
        "groupLabel": "Details",
        "children": [
          {
            "groupId": "details-tabs-personal",
            "groupLabel": "Personal Info",
            "target": {
              "sectionId": "details-tabs",
              "tabId": "personal",
              "fieldId": "first-name"
            }
          }
        ]
      }
    ]
  }
}
```

| Field | Required | Description |
|-------|----------|-------------|
| `navigationTitle` | No | Heading for the left navigation pane |
| `groups` | Yes* | Top-level navigation groups shown in the left pane |
| `groupId` | Yes | Unique identifier for the navigation item |
| `groupLabel` | Yes | Text shown in the navigation pane |
| `target.sectionId` | Yes | Section to activate/scroll into view |
| `target.tabId` | No | Tab to activate before focusing, when the group points into a tabbed section |
| `target.fieldId` | Yes | Field that receives focus when the group is selected |
| `children` | No | Nested subgroups shown below a parent group |

### Section Structure

Sections provide visual grouping. Every field belongs to a section. Sections can be regular (rendered as a fieldset with a heading), tabbed (rendered as a tab control), or repeating (rendered with Add/Remove row controls).

```json
{
  "sectionId": "general-info",
  "sectionTitle": "General Information",
  "sectionType": "standard",
  "fields": [ ... ]
}
```

```json
{
  "sectionId": "expense-lines",
  "sectionTitle": "Expense Line Items",
  "sectionType": "repeating",
  "minRows": 1,
  "maxRows": 50,
  "fields": [ ... ]
}
```

```json
{
  "sectionId": "details-tabs",
  "sectionTitle": "Details",
  "sectionType": "tabbed",
  "tabs": [
    {
      "tabId": "personal",
      "tabTitle": "Personal Info",
      "fields": [ ... ]
    },
    {
      "tabId": "employment",
      "tabTitle": "Employment",
      "fields": [ ... ]
    }
  ]
}
```

| Field | Required | Description |
|-------|----------|-------------|
| `sectionId` | Yes | Unique identifier for the section |
| `sectionTitle` | Yes | Display heading |
| `sectionType` | Yes | `standard`, `repeating`, or `tabbed` |
| `fields` | Yes* | Array of field objects (*not present on `tabbed` sections — use `tabs` instead) |
| `tabs` | Yes* | Array of tab objects (*only on `tabbed` sections) |
| `minRows` | No | Minimum number of rows for repeating sections (default: 0) |
| `maxRows` | No | Maximum number of rows for repeating sections (default: unlimited) |

### Field Structure

```json
{
  "fieldId": "employee-name",
  "fieldLabel": "Employee Name",
  "fieldType": "text",
  "required": true,
  "defaultValue": "",
  "placeholder": "Enter full name",
  "helpText": "As it appears on your employee badge",
  "readOnly": false,
  "visible": true,
  "value": "",
  "validation": { ... },
  "visibleWhen": { ... },
  "options": [ ... ]
}
```

| Field | Required | Description |
|-------|----------|-------------|
| `fieldId` | Yes | Unique identifier within the form |
| `fieldLabel` | Yes | Display label shown next to the control |
| `fieldType` | Yes | Control type (see Field Types below) |
| `required` | No | Whether the field must have a value before submission (default: `false`) |
| `defaultValue` | No | Initial value when the form is blank |
| `placeholder` | No | Placeholder text for text inputs |
| `helpText` | No | Explanatory text shown below the control |
| `readOnly` | No | Whether the field is display-only (default: `false`) |
| `visible` | No | Whether the field is shown (default: `true`). Static visibility. |
| `value` | No | Current value — blank in a form definition, populated when filled |
| `validation` | No | Validation rules object (see Validation below) |
| `visibleWhen` | No | Conditional visibility rule (see Conditional Logic below) |
| `options` | No | Array of options for `dropdown`, `radio`, `checkbox-group` types |

### Field Types

| `fieldType` | Renders As | `value` Type | Notes |
|-------------|-----------|--------------|-------|
| `text` | Single-line text input | `string` | Default field type |
| `textarea` | Multi-line text area | `string` | Rows determined by `validation.maxLength` or explicit `rows` property |
| `number` | Numeric input | `number` | Supports `min`, `max`, `step` in validation |
| `date` | Date picker | `string` (ISO 8601) | Format: `YYYY-MM-DD` |
| `time` | Time picker | `string` | Format: `HH:MM` |
| `datetime` | Date+time picker | `string` (ISO 8601) | Format: `YYYY-MM-DDTHH:MM` |
| `checkbox` | Single checkbox | `boolean` | For yes/no fields |
| `checkbox-group` | Group of checkboxes | `string[]` | Multi-select from options |
| `radio` | Radio button group | `string` | Single-select from options |
| `dropdown` | Select dropdown | `string` | Single-select from options |
| `email` | Email input | `string` | Browser-native email validation |
| `phone` | Phone input | `string` | Optional input mask |
| `currency` | Currency input | `number` | Formatted with currency symbol |
| `label` | Static display text | — | Non-interactive; used for instructions or headings within a section |

### Options (for dropdown, radio, checkbox-group)

```json
"options": [
  { "value": "USD", "label": "US Dollar" },
  { "value": "EUR", "label": "Euro" },
  { "value": "GBP", "label": "British Pound" }
]
```

| Field | Required | Description |
|-------|----------|-------------|
| `value` | Yes | The stored value when this option is selected |
| `label` | Yes | The display text shown to the user |

### Validation Rules

```json
"validation": {
  "minLength": 2,
  "maxLength": 100,
  "pattern": "^[A-Za-z ]+$",
  "patternMessage": "Letters and spaces only",
  "min": 0,
  "max": 10000,
  "step": 0.01,
  "inputMask": "(###) ###-####",
  "customRule": "field:start-date <= field:end-date",
  "customRuleMessage": "Start date must be before end date"
}
```

| Field | Applies To | Description |
|-------|-----------|-------------|
| `minLength` | `text`, `textarea` | Minimum character count |
| `maxLength` | `text`, `textarea` | Maximum character count |
| `pattern` | `text`, `email`, `phone` | Regex pattern for validation |
| `patternMessage` | All with `pattern` | Custom error message when pattern fails |
| `min` | `number`, `currency`, `date` | Minimum value or earliest date |
| `max` | `number`, `currency`, `date` | Maximum value or latest date |
| `step` | `number`, `currency` | Numeric step increment |
| `inputMask` | `text`, `phone` | Input mask (`#` = digit, `A` = letter, `*` = any) |
| `customRule` | Any | Cross-field validation expression |
| `customRuleMessage` | Any | Error message for custom rule failure |

### Conditional Visibility

```json
"visibleWhen": {
  "fieldId": "payment-type",
  "operator": "equals",
  "value": "CreditCard"
}
```

| Operator | Description |
|----------|-------------|
| `equals` | Field value equals the specified value |
| `notEquals` | Field value does not equal the specified value |
| `in` | Field value is in the specified array of values |
| `notEmpty` | Field has any non-empty value |
| `empty` | Field has no value |

For `in`, the `value` field is an array: `"value": ["CreditCard", "DebitCard"]`.

---

## HTML Renderer Design

### Architecture

The renderer follows the same pattern as the UAT Checklist Editor:

- **Single HTML file** — all CSS and JavaScript inline, no external dependencies.
- **File System Access API** — open and save `.form.json` files directly (Chrome/Edge required).
- **Client-side only** — no server, no network requests.
- **Responsive layout** — works on desktop and tablet screens.

### UI Layout

```
┌──────────────────────────────────────────────────┐
│  Form Title                          [Open] [Save]│
│  Form Description                                 │
│  Status: ● In Progress    Submitted By: [_______] │
├──────────────────────────────────────────────────┤
│  ┌─ Section: General Information ──────────────┐  │
│  │  Employee Name:  [________________________] │  │
│  │  Department:     [▼ Select department     ] │  │
│  │  Date:           [📅 2026-04-14           ] │  │
│  └─────────────────────────────────────────────┘  │
│                                                    │
│  ┌─ Section: Expense Line Items (Repeating) ───┐  │
│  │  Row 1: [Date] [Category ▼] [Amount] [Notes]│  │
│  │  Row 2: [Date] [Category ▼] [Amount] [Notes]│  │
│  │  [+ Add Row]                  [− Remove Row] │  │
│  └─────────────────────────────────────────────┘  │
│                                                    │
│  ┌─ Section: Approval ─────────────────────────┐  │
│  │  ○ Approved  ○ Denied  ○ Needs Revision     │  │
│  │  Comments: [                                ]│  │
│  │            [                                ]│  │
│  └─────────────────────────────────────────────┘  │
│                                                    │
│  Validation: 3 required fields remaining           │
│  [Save] [Save & Mark Submitted]                    │
└──────────────────────────────────────────────────┘
```

### Key Behaviors

- **Open:** Loads a `.form.json` file, renders all sections and fields with current values. If the form has `status: "blank"`, all fields show default values.
- **Edit:** User fills in fields. Status changes to `in-progress` on first edit. Validation errors appear inline as the user tabs between fields.
- **Save:** Writes all field values back into the JSON structure and saves to the original file. Sets `submittedDate` to current timestamp.
- **Save & Mark Submitted:** Same as Save, but also sets `status: "submitted"`.
- **Left navigation pane:** When `navigation.groups` is present, render a left-side navigation pane for larger forms. Clicking a group activates the target section/tab if needed and moves focus to the target field. The active group updates as the user moves through the form.
- **Validation summary:** Bottom bar shows count of required fields remaining and any validation errors.
- **Repeating sections:** Add Row creates a new instance of all fields in the section with default values. Remove Row deletes the last row (with confirmation if any values are filled). Each row is numbered.
- **Tabbed sections:** Rendered as a horizontal tab bar with the tab content below. Only one tab visible at a time.
- **Conditional visibility:** Fields with `visibleWhen` rules are shown/hidden dynamically as the referenced field's value changes.

---

## Session Plan

### Session 1 of 4: JSON Schema Definition & Sample Form

**Steps:**
1. Design and create `schemas/form-schema.json` — a complete JSON Schema (draft 2020-12) defining the `.form.json` format as described above. Include all top-level fields, section types (standard, repeating, tabbed), optional left-navigation metadata, field types, option structure, validation rules, and conditional visibility.
2. Create `renderer/samples/simple-contact.form.json` — a simple contact form with one standard section containing text, email, phone, and textarea fields. Include validation rules (required, email pattern, phone input mask).
3. Create `renderer/samples/expense-report.form.json` — a more complex form demonstrating: two standard sections (employee info, approval), one repeating section (expense line items with date, dropdown category, currency amount, text notes), left-navigation groups targeting sections, conditional visibility (show "Denial Reason" textarea when approval status is "Denied"), and cross-field validation.
4. Create `renderer/samples/employee-onboarding.form.json` — a form demonstrating tabbed sections: Personal Info tab, Employment tab, Benefits tab. Include radio buttons, checkbox groups, dropdowns, date fields, and navigation groups where the tabbed section is the parent group and each tab page is a child subgroup.
5. Validate all three sample files against the schema using a JSON Schema validator (install `ajv-cli` or use a Python validator).
6. Create `schemas/README.md` documenting the schema with a field-type quick reference table and navigation metadata reference.
7. Build check: `dotnet build src/AccessFormJson.Contracts/` still succeeds.

**Creates:** `schemas/form-schema.json`, `renderer/samples/*.form.json`, `schemas/README.md`
**Touches:** None
**Ends with:** All sample files validate against the schema; schema is complete and covers all field types, section types, navigation metadata, validation rules, and conditional visibility
**Progress keys:** `session-1/schema`, `session-1/simple-sample`, `session-1/expense-sample`, `session-1/onboarding-sample`, `session-1/validation`, `session-1/readme`

### Session 2 of 4: Core HTML Renderer — File I/O & Basic Fields

**Steps:**
1. Create `renderer/index.html` with the foundational structure:
   - HTML skeleton with inline CSS (no external stylesheets).
   - Top bar with form title, description, status indicator, and Open/Save buttons.
   - Main layout that supports a left navigation pane for large forms and collapses cleanly on narrow screens.
   - File System Access API integration: `showOpenFilePicker()` for Open, `showSaveFilePicker()` / `createWritable()` for Save. Same pattern as the UAT Checklist Editor.
   - JSON parsing and a `renderForm(formData)` function that iterates over sections and fields.
2. Implement rendering for standard sections as bordered fieldsets with headings.
3. Implement field renderers for the core field types:
   - `text` — `<input type="text">` with placeholder support.
   - `textarea` — `<textarea>` with configurable rows.
   - `number` — `<input type="number">` with min/max/step attributes.
   - `date` — `<input type="date">`.
   - `checkbox` — `<input type="checkbox">`.
   - `dropdown` — `<select>` populated from options array.
   - `label` — static `<span>` or `<p>` for display-only text.
4. Implement two-way data binding: field changes update the in-memory JSON model. Save writes the updated model back to the file.
5. Implement the `submittedBy` text input in the header area.
6. Implement status management: `blank` → `in-progress` on first edit, `in-progress` → `submitted` on "Save & Mark Submitted".
7. Implement left navigation pane rendering when `navigation.groups` exists:
   - Render named groups as buttons/links in a left panel.
   - Highlight the active group as the user moves through the form.
   - Clicking a group scrolls to the target section and focuses the target field.
   - On narrow screens, collapse the navigation pane into a top "Jump to section" control.
8. Test with `simple-contact.form.json` — all fields render, values are captured, save round-trips correctly (open → edit → save → reopen → values preserved).

**Creates:** `renderer/index.html` (initial version)
**Touches:** None
**Ends with:** Renderer opens `simple-contact.form.json`, renders all fields, optionally renders navigation for forms that define it, captures values, and saves correctly. Open → edit → save → reopen round-trip preserves all data.
**Progress keys:** `session-2/html-skeleton`, `session-2/file-io`, `session-2/standard-sections`, `session-2/core-fields`, `session-2/data-binding`, `session-2/status`, `session-2/navigation-pane`, `session-2/roundtrip-test`

### Session 3 of 4: Advanced Fields, Repeating Sections & Tabbed Sections

**Steps:**
1. Implement remaining field type renderers:
   - `radio` — radio button group from options array.
   - `checkbox-group` — group of checkboxes, value is array of selected option values.
   - `email` — `<input type="email">` with browser-native validation.
   - `phone` — `<input type="tel">` with optional input mask rendering.
   - `time` — `<input type="time">`.
   - `datetime` — `<input type="datetime-local">`.
   - `currency` — `<input type="number">` with currency formatting/symbol.
2. Implement repeating section rendering:
   - Render section with a numbered row for each instance of the field set.
   - "Add Row" button creates a new row with default values. Row numbering updates automatically.
   - "Remove Row" button removes the last row. If any values are filled, show a confirmation prompt.
   - Respect `minRows` and `maxRows` constraints — disable Add/Remove buttons at limits.
   - Store repeating section data as an array of row objects in the JSON: `"rows": [{ "field-id": "value", ... }, ...]`.
   - If a repeating section has a navigation target, clicking its navigation item focuses the lowest-tab-order field in the first visible row.
3. Implement tabbed section rendering:
   - Horizontal tab bar with tab titles.
   - Only the active tab's fields are visible.
   - Tab switching preserves entered values.
   - All tabs' data is saved to JSON regardless of which tab is active.
   - If a navigation target references a `tabId`, selecting that navigation item activates the tab before focusing the target field.
4. Test with `expense-report.form.json` — repeating line items work correctly, add/remove rows, values saved per row, and the left navigation jumps to the repeating section correctly.
5. Test with `employee-onboarding.form.json` — tabs render and switch correctly, all tab data is saved, and tab child navigation items activate the correct tab and focus target field.

**Creates:** None (extends `renderer/index.html`)
**Touches:** `renderer/index.html`
**Ends with:** All field types render correctly. Repeating sections support add/remove with min/max enforcement. Tabbed sections switch correctly and preserve data. Left navigation activates the right section/tab target. Both sample forms round-trip successfully.
**Progress keys:** `session-3/remaining-fields`, `session-3/repeating-sections`, `session-3/tabbed-sections`, `session-3/navigation-targeting`, `session-3/expense-test`, `session-3/onboarding-test`

### Session 4 of 4: Validation, Conditional Logic & Polish

**Steps:**
1. Implement inline field validation:
   - `required` — show error on blur if field is empty.
   - `minLength` / `maxLength` — character count validation with error message.
   - `pattern` — regex validation with `patternMessage` as the error text.
   - `min` / `max` — range validation for number, currency, and date fields.
   - `inputMask` — apply input mask to text and phone fields (basic implementation: format on input, strip mask characters for stored value).
   - Validation errors appear as inline messages below the field in red text.
2. Implement cross-field validation (`customRule`):
   - Parse the simple expression syntax: `field:<fieldId> <operator> field:<fieldId>` or `field:<fieldId> <operator> <literal>`.
   - Supported operators: `<=`, `>=`, `<`, `>`, `==`, `!=`.
   - Evaluate on any change to referenced fields.
   - Show error using `customRuleMessage`.
3. Implement conditional visibility (`visibleWhen`):
   - On load and on change of the referenced field, evaluate the condition.
   - Show/hide the target field with a smooth transition (CSS).
   - When a field is hidden, exclude its value from validation (a hidden required field should not block submission).
4. Implement the validation summary bar at the bottom:
   - Count of required fields remaining (empty required fields).
   - Count of fields with validation errors.
   - "Save & Mark Submitted" button is disabled if any validation errors exist.
   - "Save" button is always enabled (allows saving work-in-progress with incomplete data).
5. Implement "Save & Mark Submitted" behavior:
   - Run full validation on all visible fields.
   - If valid: set `status: "submitted"`, set `submittedDate`, save file.
   - If invalid: scroll to first error, show summary of all errors.
6. Polish and accessibility:
   - Keyboard navigation: Tab through fields in order, Enter to add rows, Escape to cancel.
   - ARIA labels on all form controls.
   - Make the left navigation pane keyboard accessible, with clear active-state semantics and focus handling.
   - Print-friendly CSS: `@media print` hides buttons, shows all values as text.
   - Responsive layout: stack label/field vertically on narrow screens.
7. Update `renderer/README.md` with usage instructions, browser requirements, and screenshot descriptions.
8. Final round-trip test with all three sample forms: open → fill → validate → save → reopen → verify all data preserved.

**Creates:** `renderer/README.md`
**Touches:** `renderer/index.html`
**Ends with:** All validation types work correctly. Conditional visibility shows/hides fields dynamically. Validation summary is accurate. All three sample forms pass full round-trip testing. Print layout is clean.
**Progress keys:** `session-4/inline-validation`, `session-4/cross-field`, `session-4/conditional-visibility`, `session-4/validation-summary`, `session-4/submit-flow`, `session-4/accessibility`, `session-4/readme`, `session-4/final-test`

---

## Code Style

- **HTML/CSS/JS:** All inline in a single file. No external dependencies or frameworks.
- **JavaScript:** Modern ES2020+ syntax. `const`/`let` only, no `var`. Template literals for HTML generation.
- **CSS:** CSS custom properties (variables) for theming. Mobile-first responsive design.
- **JSON Schema:** Draft 2020-12 with `$defs` for reusable type definitions.
- **Field IDs:** Kebab-case (`employee-name`, not `employeeName` or `EmployeeName`).
- **Section IDs:** Kebab-case.

## Testing

Testing for this session set is manual — open each sample form in Chrome/Edge, fill in all field types, verify validation, save, and reopen. The session verification step will review the HTML source and the JSON schema for correctness.

```bash
# Validate sample files against schema (after ajv-cli or Python validator is set up)
ajv validate -s schemas/form-schema.json -d "renderer/samples/*.form.json"

# Open renderer in browser
# Chrome/Edge: open renderer/index.html directly or via a local HTTP server
```
