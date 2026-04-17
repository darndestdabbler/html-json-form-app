# Verification Round 1

ISSUES FOUND
### Issue 1
**Category:** Schema Design Ambiguity
**Severity:** Major
**Issue**
The `labelField` type's contract is ambiguous. It inherits `fieldLabel` as a required property from `baseField` and also defines a `value` property. The `employee-onboarding.form.json` sample provides both a `fieldLabel` ("Welcome Note") and a `value` ("Complete each tab..."). It is unclear to a downstream renderer how to display this. For example, should it render a heading and a paragraph, just the value, or something else? This ambiguity creates a significant risk of inconsistent renderer implementations.

**Location**
- `schemas/form-schema.json` at `/$defs/labelField`
- `renderer/samples/employee-onboarding.form.json` at `/sections/0/fields/0`
- `schemas/README.md` in the "Field Type Quick Reference" table

**Fix**
Clarify the intent by making one property the canonical source of the display text and disallowing or deprecating the other for this field type. A recommended approach:
1.  In `schemas/form-schema.json`, redefine `labelField` to clarify the roles. Since it's a non-interactive element, it should not inherit all of `baseField`'s properties. A better definition would be:
    ```json
    "labelField": {
      "type": "object",
      "required": [
        "fieldId",
        "fieldType",
        "fieldLabel"
      ],
      "properties": {
        "fieldId": { "$ref": "#/$defs/identifier" },
        "fieldType": { "const": "label" },
        "fieldLabel": {
          "type": "string",
          "minLength": 1,
          "description": "The static text content to display for the label."
        },
        "visibleWhen": { "$ref": "#/$defs/visibleWhen" },
        "helpText": { "type": "string" }
      },
      "unevaluatedProperties": false
    }
    ```
2.  Update the `employee-onboarding.form.json` sample to conform to the new structure, moving the main text into `fieldLabel`:
    ```json
    {
      "fieldId": "welcome-note",
      "fieldType": "label",
      "fieldLabel": "Complete each tab and save your progress at any time.",
      "helpText": "Welcome Note" 
    }
    ```
    (Or remove `helpText` if "Welcome Note" is considered unnecessary metadata).
3.  Update `schemas/README.md` to state that for `fieldType: "label"`, the `fieldLabel` property contains the text to be displayed.

### Issue 2
**Category:** Schema Best Practice
**Severity:** Minor
**Issue**
The `dateField`, `timeField`, and `dateTimeField` definitions in the schema use a `pattern` to validate the format of the `value` and `defaultValue` properties but omit the standard `format` keyword. While `pattern` enforces structural correctness, `format` provides semantic meaning that can be used by validators and other tooling for more intelligent processing or UI generation.

**Location**
- `schemas/form-schema.json` at `/$defs/dateField`
- `schemas/form-schema.json` at `/$defs/timeField`
- `schemas/form-schema.json` at `/$defs/dateTimeField`

**Fix**
In `schemas/form-schema.json`, add the appropriate `format` keyword to the `defaultValue` and `value` properties of each field definition.
- For `dateField`: `"format": "date"`
- For `timeField`: `"format": "time"`
- For `dateTimeField`: `"format": "date-time"`

### Issue 3
**Category:** Documentation Inaccuracy
**Severity:** Minor
**Issue**
The `schemas/README.md` file incorrectly documents the `datetime` field type's stored value. It lists the format as `YYYY-MM-DDTHH:MM`, but the schema's validation pattern (`...T\\d{2}:\\d{2}(?::\\d{2})?$`) correctly allows for optional seconds.

**Location**
`schemas/README.md` in the "Field Type Quick Reference" table, `datetime` row.

**Fix**
Update the documentation to accurately reflect the schema. Change the "Stored Value" for `datetime` from `YYYY-MM-DDTHH:MM string or null` to `YYYY-MM-DDTHH:MM[:SS] string or null`.

### Issue 4
**Category:** Schema Design
**Severity:** Minor
**Issue**
The definition for `visibleWhen` in the schema uses a `oneOf` containing five nearly identical subschemas. This approach is functionally correct but is verbose and increases schema maintenance overhead. A more idiomatic and consolidated approach would use conditional applicators.

**Location**
`schemas/form-schema.json` at `/$defs/visibleWhen`

**Fix**
Refactor the `visibleWhen` definition to use a single object schema with conditional requirements based on the `operator` property's value. For example, using `if`/`then` or combining `dependentRequired` with `oneOf` on the properties themselves. This is a non-critical refactoring to improve schema quality.

---

# Verification Round 2

VERIFIED

All round-1 issues have been addressed, and the deliverables are correct and complete:

1. **Schema (`form-schema.json`):** Valid draft 2020-12, covers all required top-level fields, all three section types (standard, repeating, tabbed), all 14 field types, option structure, validation rules (length, pattern, numeric range, input mask, custom rules with `dependentRequired`), and conditional visibility (`equals`, `notEquals`, `in`, `notEmpty`, `empty`). The `fieldLabel` convention is consistently used. Date/time fields carry `format` annotations as requested in round-1 fixes.

2. **Samples validate:** All three sample files pass against the schema per the provided validation summary.

3. **`simple-contact.form.json`:** Standard section with text, email, phone, textarea. Includes required flags, email pattern, phone input mask, and length validations.

4. **`expense-report.form.json`:** Two standard sections (employee info, approval) plus one repeating section (expense lines with date, dropdown category, currency amount, text notes). Conditional visibility on "denial-reason" (`visibleWhen` equals "Denied"). Cross-field validation on trip-end-date (`customRule`).

5. **`employee-onboarding.form.json`:** Tabbed section with Personal Info, Employment, and Benefits tabs. Uses radio buttons, checkbox, checkbox-group, dropdowns, date, email, text, and label fields. `fieldLabel` is used consistently; `helpText` is optional metadata only.

6. **`schemas/README.md`:** Documents all top-level fields, section types, field-type quick reference table (including `datetime` as `YYYY-MM-DDTHH:MM[:SS]`), reusable structures, and sample file inventory. Correctly notes that `label` field renders from `fieldLabel`.

7. **Build check:** `dotnet build` succeeds with 0 warnings/errors.

No remaining correctness, completeness, or downstream-risk issues identified.
