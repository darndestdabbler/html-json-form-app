# Accessibility Compliance Spec (WCAG 2.1 Level AA)

> **Purpose:** Audit and remediate the HTML form renderer and all generated `.form.json` output for full compliance with Web Content Accessibility Guidelines (WCAG) Version 2.1, Level AA.
> **Created:** 2026-04-14
> **Session Set:** `docs/session-sets/accessibility/`
> **Prerequisite:** Session set `form-schema-renderer` complete (renderer fully functional with all field types, validation, repeating sections, tabbed sections, and conditional visibility)
> **Workflow:** Claude Code implements per session → Cross-provider verification each session

---

## Project Overview

This session set performs a structured accessibility audit of the HTML form renderer against WCAG 2.1 Level AA success criteria, remediates all identified issues, and establishes patterns that ensure future changes maintain compliance. The scope covers the renderer (`renderer/index.html`) and the JSON form schema conventions that influence accessible output.

Accessibility is not optional — the value proposition of this project (replacing online forms for small organizations) means the renderer will be used by people with a wide range of abilities, assistive technologies, and devices. A single-file HTML application with no framework dependencies is in an excellent position to be fully accessible if the markup is correct from the start.

### WCAG 2.1 Level AA Scope

WCAG 2.1 Level AA includes all Level A and Level AA success criteria across four principles:

| Principle | Key Areas for This Project |
|-----------|---------------------------|
| **Perceivable** | Text alternatives, adaptable structure, distinguishable content (color contrast, text resize, reflow) |
| **Operable** | Keyboard accessible, enough time, navigable (focus order, focus visible, headings, labels), input modalities |
| **Understandable** | Readable, predictable, input assistance (error identification, labels, error prevention) |
| **Robust** | Compatible with assistive technologies (valid HTML, name/role/value, status messages) |

### What's In Scope

- The HTML form renderer (`renderer/index.html`) — all interactive controls, navigation, validation feedback, status messages, and print output.
- The JSON form schema (`schemas/form-schema.json`) — any schema additions needed to support accessible output (e.g., `ariaDescribedBy` or `fieldGroup` properties if needed).
- All sample `.form.json` files — updated to use any new schema properties.
- The Access extractor's output — ensuring generated `.form.json` files produce accessible forms (label quality, field grouping).

### What's Out of Scope

- The extractor CLI itself (console application — no UI accessibility concerns).
- Accessibility of the Access form designer experience (that's Microsoft's responsibility).
- WCAG 2.1 Level AAA criteria (targeted but not required).

---

## Audit Criteria Mapped to Renderer Features

### Perceivable

#### 1.1.1 Non-text Content (Level A)
- All icons (if any) and interactive elements have text alternatives.
- The status indicator (●) has an `aria-label` or `sr-only` text equivalent.

#### 1.3.1 Info and Relationships (Level A)
- Form fields use `<label>` elements with explicit `for`/`id` association — not placeholder-only labeling.
- Sections use `<fieldset>` with `<legend>` for visual and semantic grouping.
- Tabbed sections use `role="tablist"`, `role="tab"`, and `role="tabpanel"` with proper `aria-selected`, `aria-controls`, and `aria-labelledby` relationships.
- Repeating sections use a clear structure — each row is a `<fieldset>` or uses `aria-label` to identify its row number (e.g., "Expense Line Item 3").
- Data tables (if any) use `<th>` with `scope` attributes.
- Headings follow a logical hierarchy (`<h1>` for form title, `<h2>` for sections, `<h3>` for tabs if needed).

#### 1.3.2 Meaningful Sequence (Level A)
- DOM order matches visual order. Fields render in the same sequence they appear in the JSON.
- Repeating section rows maintain sequential DOM order when rows are added or removed.

#### 1.3.3 Sensory Characteristics (Level A)
- Instructions do not rely solely on shape, color, size, or visual location. Validation errors include text descriptions, not just red borders.

#### 1.3.4 Orientation (Level AA)
- Content is not locked to a single display orientation.

#### 1.3.5 Identify Input Purpose (Level AA)
- Common input fields use `autocomplete` attributes where appropriate: `name`, `email`, `tel`, `street-address`, `postal-code`, `country`, etc.
- The schema may include an optional `autocomplete` property on fields, populated by the extractor based on field name heuristics.

#### 1.4.1 Use of Color (Level A)
- Validation error states use both color (red) AND an icon or text indicator.
- Required field indicators use both color AND a text marker (asterisk with `sr-only` "required" label).
- Status indicator uses both color AND text label.

#### 1.4.3 Contrast (Minimum) (Level AA)
- All text meets 4.5:1 contrast ratio against its background.
- Large text (18pt+, or 14pt+ bold) meets 3:1 contrast ratio.
- Focus indicators meet 3:1 contrast against adjacent colors.
- Validation error text meets contrast requirements against both the field background and the page background.

#### 1.4.4 Resize Text (Level AA)
- Text can be resized up to 200% without loss of content or functionality.
- Layout adapts — no horizontal scrolling at 200% zoom on a 1280px viewport.

#### 1.4.10 Reflow (Level AA)
- Content reflows to a single column at 320px CSS width (equivalent to 400% zoom on a 1280px viewport).
- No two-dimensional scrolling for text content.

#### 1.4.11 Non-text Contrast (Level AA)
- UI component boundaries (input borders, button outlines, tab indicators) meet 3:1 contrast against adjacent colors.
- Focus indicators meet 3:1 contrast.
- Active tab indicator meets 3:1 contrast against inactive tabs.

#### 1.4.13 Content on Hover or Focus (Level AA)
- Any tooltip or help text that appears on hover/focus is dismissible (Escape), hoverable (mouse can move into it without it disappearing), and persistent (stays visible until dismissed or focus moves).

### Operable

#### 2.1.1 Keyboard (Level A)
- All form controls are reachable and operable via keyboard.
- Tab key moves through fields in logical order.
- Enter activates buttons and submits actions.
- Space toggles checkboxes and activates buttons.
- Arrow keys navigate within radio groups, tab bars, and dropdowns.
- Escape closes any open dropdown, tooltip, or modal.
- Repeating section "Add Row" and "Remove Row" are keyboard accessible.

#### 2.1.2 No Keyboard Trap (Level A)
- Focus is never trapped in any control. Tab always moves forward; Shift+Tab always moves backward.
- Tabbed sections allow Tab to exit the tab panel, not cycle within it.

#### 2.1.4 Character Key Shortcuts (Level A)
- No single-character keyboard shortcuts (unless provided, in which case they can be turned off or remapped).

#### 2.4.1 Bypass Blocks (Level A)
- A "Skip to form content" link is provided if the header/toolbar area is substantial.
- Section headings serve as landmarks for screen reader navigation.

#### 2.4.2 Page Titled (Level A)
- The `<title>` element reflects the form title: e.g., "Expense Report — Form Renderer".

#### 2.4.3 Focus Order (Level A)
- Focus order follows the visual layout: header → first section → first field → through fields → next section → footer buttons.
- When a repeating section row is added, focus moves to the first field in the new row.
- When a row is removed, focus moves to the last field in the previous row (or the Add Row button if no rows remain).

#### 2.4.6 Headings and Labels (Level AA)
- Every section has a heading.
- Every form field has a visible label.
- Headings and labels are descriptive (not generic like "Section 1" unless the form designer chose that name).

#### 2.4.7 Focus Visible (Level AA)
- All focusable elements have a visible focus indicator.
- Focus indicator is at least 2px solid outline with sufficient contrast.
- Custom focus styles do not rely solely on color change.

#### 2.5.1 Pointer Gestures (Level A)
- No functionality requires multipoint or path-based gestures. All actions are achievable with single-point clicks/taps.

#### 2.5.3 Label in Name (Level A)
- The accessible name of each control contains the visible label text.

#### 2.5.4 Motion Actuation (Level A)
- No functionality is triggered by device motion.

### Understandable

#### 3.1.1 Language of Page (Level A)
- `<html lang="en">` is set (or the appropriate language).

#### 3.2.1 On Focus (Level A)
- No context change occurs when a field receives focus.

#### 3.2.2 On Input (Level A)
- No context change occurs when the user changes a field value. Conditional visibility changes are applied smoothly and do not move focus unexpectedly.
- When a field becomes visible due to a `visibleWhen` condition, focus remains on the triggering field — the user must explicitly Tab to the newly visible field.

#### 3.3.1 Error Identification (Level A)
- Validation errors identify the field in error by name.
- Error messages are specific: "Employee Name is required" not "Error in field."
- Errors are associated with their field via `aria-describedby` linking the field to its error message element.

#### 3.3.2 Labels or Instructions (Level A)
- Every field has a visible label.
- Required fields are identified before the user encounters them (asterisk or "Required" text).
- `helpText` is rendered as persistent instructions below the field, linked via `aria-describedby`.

#### 3.3.3 Error Suggestion (Level AA)
- When a validation error is detected and a suggestion is possible, provide it: "Email must be in the format name@example.com" not just "Invalid email."
- Pattern validation uses `patternMessage` from the schema.

#### 3.3.4 Error Prevention — Legal, Financial, Data (Level AA)
- "Save & Mark Submitted" runs full validation and shows a summary before committing.
- The user can review the full form before submission.
- Submitted forms can be re-opened and corrected (re-saved).

#### 3.3.8 Accessible Authentication (Level AA — WCAG 2.2, but included for completeness)
- Not applicable — no authentication in the renderer.

### Robust

#### 4.1.2 Name, Role, Value (Level A)
- All custom controls (tab bars, repeating section controls) expose correct ARIA roles, names, and states.
- Dynamic content updates (adding/removing rows, validation messages appearing) use `aria-live` regions or `role="status"` / `role="alert"` as appropriate.

#### 4.1.3 Status Messages (Level AA)
- Validation summary updates use `role="status"` with `aria-live="polite"` so screen readers announce changes without moving focus.
- Save confirmation uses `role="status"`.
- Error count changes in the validation bar use `aria-live="polite"`.
- Individual field validation errors on blur use `aria-describedby` (not `aria-live` — the error is associated with the field, not announced globally).

---

## Schema Additions for Accessibility

The following optional properties are added to the JSON form schema to support accessible output. These are populated automatically by the extractor where possible and can be hand-authored.

| Property | Level | On | Purpose |
|----------|-------|----|---------|
| `autocomplete` | Field | `1.3.5` | Maps to the HTML `autocomplete` attribute. Values: `name`, `email`, `tel`, `street-address`, `postal-code`, `country-name`, etc. |
| `fieldDescription` | Field | `3.3.2` | Extended description linked via `aria-describedby`. Distinct from `helpText` — this is for screen-reader-only context that supplements the visible help text. |

No structural schema changes are required — the existing `fieldLabel`, `helpText`, `required`, and `validation.patternMessage` properties already provide the data needed for accessible rendering.

---

## Session Plan

### Session 1 of 3: Audit, Semantic Structure & Keyboard Navigation

**Steps:**
1. Perform a structured WCAG 2.1 Level AA audit of the current `renderer/index.html`:
   - Use the criteria checklist above as the audit framework.
   - Document each criterion as Pass, Fail, or Not Applicable.
   - Save the audit report as `docs/session-sets/accessibility/wcag-audit-report.md`.
2. Remediate semantic structure issues (Perceivable — Info and Relationships):
   - Ensure all form fields use `<label>` with explicit `for`/`id` association.
   - Wrap sections in `<fieldset>` with `<legend>`.
   - Fix heading hierarchy: `<h1>` for form title, `<h2>` for section titles.
   - Implement proper ARIA roles for tabbed sections: `tablist`, `tab`, `tabpanel` with `aria-selected`, `aria-controls`, `aria-labelledby`.
   - Label repeating section rows with row numbers via `aria-label` on each row container.
3. Remediate keyboard navigation issues (Operable — Keyboard):
   - Verify and fix Tab order to follow visual layout.
   - Implement arrow key navigation within radio groups and tab bars.
   - Ensure Escape closes any open dropdowns or tooltips.
   - Implement focus management for repeating sections: focus first field of new row on Add, focus previous row's last field (or Add button) on Remove.
4. Implement visible focus indicators:
   - 2px solid outline with at least 3:1 contrast against adjacent colors.
   - Consistent across all interactive elements (inputs, buttons, tabs, checkboxes, radios).
5. Add "Skip to form content" link as the first focusable element.
6. Set `<html lang="en">` and dynamic `<title>` reflecting the form name.
7. Verify all remediations against the audit criteria. Update the audit report with Pass/Fail status changes.

**Creates:** `docs/session-sets/accessibility/wcag-audit-report.md`
**Touches:** `renderer/index.html`
**Ends with:** All Level A and Level AA criteria related to structure, keyboard, and focus are passing. Audit report reflects current status.
**Progress keys:** `session-1/audit`, `session-1/semantic-structure`, `session-1/keyboard-nav`, `session-1/focus-indicators`, `session-1/skip-link`, `session-1/lang-title`, `session-1/audit-update`

### Session 2 of 3: Color Contrast, Error Handling & Status Messages

**Steps:**
1. Audit and fix color contrast (Perceivable — Distinguishable):
   - Verify all text meets 4.5:1 contrast ratio. Use computed CSS values against background colors.
   - Verify all UI component boundaries (input borders, buttons, active tab indicators) meet 3:1 contrast.
   - Verify focus indicators meet 3:1 contrast against adjacent colors.
   - Fix any failing elements by adjusting colors in the CSS custom properties.
   - Ensure validation errors do not rely solely on color: add an error icon (inline SVG or CSS-generated content) alongside the red text.
   - Ensure required field indicators use both the asterisk AND `aria-required="true"` on the input, plus a `sr-only` span reading "required".
2. Implement accessible validation error handling (Understandable — Input Assistance):
   - Each field with a validation error gets an `aria-describedby` reference pointing to the error message element.
   - Each field with an error gets `aria-invalid="true"`.
   - Error messages are specific and include the field name: "Employee Name is required", "Email must be in the format name@example.com".
   - `helpText` is rendered as a `<span>` linked to the field via `aria-describedby`. If both help text and an error message exist, both IDs are included in `aria-describedby` (space-separated).
3. Implement accessible status messages (Robust — Status Messages):
   - Validation summary bar uses `role="status"` with `aria-live="polite"`.
   - Save confirmation feedback uses `role="status"`.
   - "Save & Mark Submitted" validation failure summary uses `role="alert"` (more urgent — screen reader announces immediately).
4. Implement text resize and reflow (Perceivable — Adaptable):
   - Test at 200% browser zoom on a 1280px viewport — verify no content loss or horizontal scrolling.
   - Test at 320px CSS width equivalent — verify single-column reflow.
   - Fix any overflow or layout issues using responsive CSS adjustments.
5. Implement `autocomplete` attribute support:
   - Add optional `autocomplete` property to the JSON form schema.
   - Render the `autocomplete` attribute on matching `<input>` elements.
   - Update the Access extractor's `ConventionEngine` to infer `autocomplete` values from common field names (e.g., field containing "email" → `autocomplete="email"`, field containing "phone" → `autocomplete="tel"`).
6. Update the audit report with all new Pass/Fail status changes.

**Creates:** None
**Touches:** `renderer/index.html`, `schemas/form-schema.json` (add `autocomplete` property), `src/AccessFormJson.Extractor/Analysis/ConventionEngine.cs` (add autocomplete inference), `docs/session-sets/accessibility/wcag-audit-report.md`
**Ends with:** All color contrast criteria passing. All error handling criteria passing. Status messages announced correctly by screen readers. Reflow works at 320px width. Audit report is current.
**Progress keys:** `session-2/color-contrast`, `session-2/error-handling`, `session-2/status-messages`, `session-2/reflow`, `session-2/autocomplete`, `session-2/audit-update`

### Session 3 of 3: Conditional Visibility, Repeating Sections, Print & Final Audit

**Steps:**
1. Remediate conditional visibility for accessibility:
   - When a field becomes visible due to a `visibleWhen` condition change, the appearance is announced via an `aria-live="polite"` region (e.g., "Additional field: Denial Reason is now visible").
   - When a field is hidden, its validation state is cleared and it is removed from the tab order (`display: none` handles both).
   - Focus remains on the triggering field when visibility changes — no unexpected focus movement.
2. Remediate repeating section accessibility:
   - Each row container has `aria-label="[Section Title] row [N]"` (e.g., "Expense Line Items row 3").
   - Add Row button has `aria-label="Add row to [Section Title]"`.
   - Remove Row button has `aria-label="Remove last row from [Section Title]"`.
   - Row count changes announced via `aria-live="polite"` region: "Row 4 added to Expense Line Items" / "Row 4 removed from Expense Line Items".
   - When a row is added, focus moves to the first field in the new row. A brief delay (e.g., 100ms via `setTimeout`) ensures the DOM is updated before focus is set.
   - When the last row is removed and rows remain, focus moves to the first field in the now-last row. When the only row is removed (if `minRows = 0`), focus moves to the Add Row button.
3. Remediate print stylesheet accessibility:
   - `@media print` hides buttons, interactive elements, and navigation.
   - All field values are rendered as readable text.
   - Repeating sections print as tables or clearly separated rows.
   - Conditional fields that are hidden print as hidden (not revealed in print).
   - Color contrast is maintained in print (no light-gray-on-white text).
4. Perform final comprehensive audit:
   - Re-test every WCAG 2.1 Level AA criterion from the checklist.
   - Test with keyboard only (no mouse).
   - Test with browser zoom at 200% and 400%.
   - Test at 320px viewport width.
   - Document results in the audit report.
5. Create `docs/accessibility-statement.md`:
   - Conformance level: WCAG 2.1 Level AA.
   - Scope: HTML form renderer.
   - Known limitations (if any).
   - Browser support: Chrome, Edge (File System Access API requirement).
   - How to report accessibility issues.
6. Update all sample `.form.json` files with any new schema properties added during this session set (e.g., `autocomplete` values).
7. Final audit report update — all criteria should be Pass or Not Applicable.

**Creates:** `docs/accessibility-statement.md`
**Touches:** `renderer/index.html`, `renderer/samples/*.form.json`, `docs/session-sets/accessibility/wcag-audit-report.md`
**Ends with:** All WCAG 2.1 Level AA criteria are Pass or Not Applicable. Keyboard-only navigation works end-to-end. Zoom and reflow pass. Accessibility statement is complete. Final audit report documents full compliance.
**Progress keys:** `session-3/conditional-visibility-a11y`, `session-3/repeating-sections-a11y`, `session-3/print-a11y`, `session-3/final-audit`, `session-3/a11y-statement`, `session-3/sample-updates`, `session-3/audit-final`

---

## Code Style

- **ARIA attributes:** Use native HTML semantics first (`<button>`, `<fieldset>`, `<label>`) before adding ARIA. ARIA is a supplement, not a replacement.
- **Screen-reader-only text:** Use the `sr-only` CSS class pattern (position: absolute, clip, overflow: hidden) for text that should be read by screen readers but not displayed visually.
- **Focus management:** Use `element.focus()` with `{ preventScroll: true }` where appropriate. Always provide a visual focus indicator.
- **Live regions:** Use `aria-live="polite"` for non-urgent updates (status changes, row counts). Use `role="alert"` sparingly — only for validation error summaries on submission.
- **ID generation:** Field IDs in the HTML follow the pattern `field-{fieldId}`, error message IDs follow `error-{fieldId}`, help text IDs follow `help-{fieldId}`. This ensures unique, predictable IDs for `aria-describedby` references.

## Testing

Automated accessibility testing tools catch roughly 30-40% of WCAG issues. Manual testing is essential.

```bash
# Automated audit (install axe-cli or use browser DevTools Lighthouse)
# Note: automated tools are a supplement, not a substitute for manual testing
npx axe renderer/index.html

# Manual testing checklist:
# 1. Keyboard-only: Tab through entire form, fill all fields, submit
# 2. Screen reader: NVDA (Windows) or VoiceOver (Mac) — verify all labels,
#    errors, and status messages are announced
# 3. Zoom: 200% and 400% on 1280px viewport
# 4. Reflow: 320px viewport width
# 5. Color contrast: use browser DevTools or a contrast checker tool
```
