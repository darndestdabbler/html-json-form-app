# Access Form Extractor CLI Spec

> **Purpose:** Build a .NET CLI tool that reads Microsoft Access form definitions via COM automation and emits `.form.json` files conforming to the JSON form schema.
> **Created:** 2026-04-14
> **Session Set:** `docs/session-sets/access-extractor/`
> **Prerequisite:** Session set `form-schema-renderer` complete (JSON schema finalized, renderer working, sample forms validated)
> **Workflow:** Claude Code implements per session → Cross-provider verification each session

---

## Project Overview

The Access Form Extractor is a .NET console application that reads form definitions from an Access `.accdb` database using COM automation, analyzes the layout and control properties, applies convention-based inference rules, and emits one `.form.json` file per form. The output files conform to the JSON form schema defined in the `form-schema-renderer` session set and can be opened directly in the HTML renderer.

### Pipeline

```
┌─────────────┐    ┌──────────────────┐    ┌───────────────────┐    ┌──────────────┐
│  .accdb     │ →  │  COM Extraction  │ →  │  Layout Analysis  │ →  │  .form.json  │
│  (Access)   │    │  (properties)    │    │  (conventions)    │    │  (per form)  │
└─────────────┘    └──────────────────┘    └───────────────────┘    └──────────────┘
```

### Design Philosophy

- **Opinionated with escape hatches.** The extractor makes reasonable assumptions by default, tells the user what it assumed via INFO messages, and documents how to override each assumption using the Access `Tag` property.
- **Convention over configuration.** A single-tab tab control means "repeating section." A text box with `EnterKeyBehavior = True` or `ScrollBars > 0` means "textarea." A field named "Email" gets email validation inferred. The designer doesn't need to learn a new tool — they use Access as the visual form editor and the `Tag` property as the annotation layer.
- **Navigation metadata should be extracted, not re-inferred by the renderer.** If an Access form communicates higher-level grouping through tab pages, repeating sections, or explicit `Tag` annotations, the extractor should emit that structure into the JSON so the renderer can build a left navigation pane without Access-specific heuristics.
- **The CLI output log is the documentation.** Every assumption is reported as an INFO message. The designer runs the tool, reads the output, and adjusts the Access form to change any incorrect inferences.
- **Semantic extraction, not pixel-faithful reproduction.** Spatial properties (Left, Top, Width, Height) are used for field ordering, same-row detection, and section boundary inference — not for reproducing the exact Access layout. The HTML renderer handles layout independently.

---

## Existing Code Base

The following files from the `Dabbler.Discovery` project are available as reference material in `src/AccessFormJson.Discovery/`. They demonstrate the established patterns for COM-based Access inspection:

| File | Relevance |
|------|-----------|
| `ComAutomationInspector.cs` | COM automation pattern: open Access via `Access.Application` ProgID, open forms in design view (`acDesign = 1`), enumerate controls with per-property try/catch, close forms. The `EnrichForms` method is the starting point for extension. |
| `AccessInventory.cs` | In-memory model for extracted metadata. `FormInfo` and `FormControlInfo` are the models that need to be extended with spatial, display, and annotation properties. |
| `MsysObjectsInspector.cs` | MSysObjects enumeration — useful for discovering all forms in the database before opening them via COM. |
| `OleDbSchemaInspector.cs` | OleDb schema extraction — useful for resolving `RowSource` queries to get combo box option lists from table data. |
| `MetadataDbBuilder.cs` | SQLite metadata DB creation — reference only, not directly used. |
| `MetadataPopulator.cs` | Metadata population — reference only, not directly used. |

These files will not be used as-is. The extractor session set creates new code in the `AccessFormJson.Extractor` and `AccessFormJson.Contracts` projects, borrowing patterns and adapting them.

---

## Access Control Type Mapping

The extractor maps Access control types to JSON form field types:

| Access Control Type | Constant | JSON `fieldType` | Notes |
|---------------------|----------|-------------------|-------|
| `acTextBox` | 109 | `text` or `textarea` | `textarea` if `EnterKeyBehavior = True` or `ScrollBars > 0` or `Height > threshold` |
| `acComboBox` | 111 | `dropdown` | Options from `RowSource` (ValueList or resolved query/table) |
| `acListBox` | 110 | `dropdown` or `checkbox-group` | `checkbox-group` if `MultiSelect` is enabled |
| `acCheckBox` | 106 | `checkbox` | Single boolean checkbox |
| `acOptionGroup` | 105 | `radio` | Container; child `acOptionButton` controls provide the options |
| `acOptionButton` | 105 | — | Child of option group; contributes to parent's `options` array |
| `acToggleButton` | 122 | `checkbox` | Treated as a toggle/boolean |
| `acLabel` | 100 | `label` | Static text; skipped unless it's a standalone section header |
| `acTabCtl` | 123 | Section boundary | See Tab Control Conventions below |
| `acSubForm` | 112 | — | Skipped (subforms require a separate form definition) |
| `acCommandButton` | 104 | — | Skipped (buttons are behavioral, not data-capturing) |
| `acImage` | 103 | — | Skipped |
| `acLine` | 102 | — | Skipped |
| `acRectangle` | 101 | — | Skipped |
| `acPageBreak` | 118 | — | Skipped |
| `acBoundObjectFrame` | 108 | — | Skipped |
| `acUnboundObjectFrame` | 114 | — | Skipped |

### Tab Control Conventions

| Tab Count | `Tag` Property | Interpretation | INFO Message |
|-----------|---------------|----------------|--------------|
| 1 tab | (none or empty) | **Repeating section** (default) | `INFO: Tab control '{name}' has a single tab ('{caption}'). Treating as a repeating section. To treat as a regular section, set the Tag property to "non-repeated" on the tab control or the tab page.` |
| 1 tab | `non-repeated` on tab control or tab page | **Standard section** | (none) |
| 2+ tabs | (any) | **Tabbed section** | (none) |

### Field Type Inference from Name and Format

When the Access control does not have explicit validation or format information, the extractor applies heuristic inference based on the field name and format string:

| Heuristic | Inferred `fieldType` | Inferred Validation | INFO Message |
|-----------|---------------------|---------------------|--------------|
| Field name contains "email" (case-insensitive) | `email` | `pattern: email regex` | `INFO: Field '{name}' inferred as email based on field name.` |
| Field name contains "phone" or "fax" | `phone` | `inputMask` from Access or default | `INFO: Field '{name}' inferred as phone based on field name.` |
| Access `Format` = "Currency" or field name contains "amount", "price", "cost", "total" | `currency` | `step: 0.01` | `INFO: Field '{name}' inferred as currency based on {reason}.` |
| Access `InputMask` is present | Preserved | Translated to `inputMask` in schema | (none — explicit, not inferred) |
| Access `ValidationRule` is present | Preserved | Translated to appropriate validation property | (none — explicit, not inferred) |

### Tag Property Overrides

The Access `Tag` property on any control can contain key-value pairs to override extractor defaults. Format: `key=value;key2=value2` (semicolon-delimited).

| Tag Key | Effect | Example |
|---------|--------|---------|
| `fieldType` | Override the inferred field type | `fieldType=textarea` |
| `required` | Force required/optional | `required=true` |
| `non-repeated` | On a single-tab tab control: treat as standard section | `non-repeated` (value-less key) |
| `helpText` | Add help text to the field | `helpText=Enter your full legal name` |
| `placeholder` | Add placeholder text | `placeholder=e.g. john@example.com` |
| `minRows` | Set minimum rows for a repeating section | `minRows=1` |
| `maxRows` | Set maximum rows for a repeating section | `maxRows=20` |
| `nav-group` | Mark a control or section boundary as a named left-navigation group | `nav-group=Billing Contact` |
| `nav-parent` | Assign a navigation group under a named parent group | `nav-parent=account-details` |
| `skip` | Exclude this control from the form JSON | `skip` (value-less key) |

### Navigation Group Extraction

When the schema supports left navigation, the extractor emits navigation metadata alongside sections using these rules:

1. Any repeating section becomes a navigation group.
2. Any tab control with multiple pages becomes a parent navigation group, and each page becomes a child navigation subgroup.
3. Any control or inferred section boundary with `Tag` containing `nav-group=<label>` becomes a navigation group even if it is not repeating or tabbed.
4. The navigation target for a group is the input control in that group with the lowest `TabIndex`. If `TabIndex` is unavailable or tied, fall back to the normal field ordering rules (`Top`, then `Left`).
5. When `nav-parent=<group-id>` is present, place the group under the referenced parent group rather than at the top level.

---

## Extended FormControlInfo Model

The existing `FormControlInfo` in `AccessInventory.cs` captures: Name, ControlType, ControlSource, DefaultValue, ValidationRule, InputMask, EventProcedures, and subform-specific properties. The extractor extends this model with the additional properties needed for layout analysis and form schema generation.

### New Properties

#### Spatial Properties (in twips; 1440 twips = 1 inch)

| Property | COM Source | Purpose |
|----------|-----------|---------|
| `Left` | `Control.Left` | Column inference, same-row detection |
| `Top` | `Control.Top` | Row inference, vertical ordering |
| `Width` | `Control.Width` | Relative width calculation |
| `Height` | `Control.Height` | Multiline detection (textarea threshold) |
| `TabIndex` | `Control.TabIndex` | Field ordering tiebreaker |

#### Display Properties

| Property | COM Source | Purpose |
|----------|-----------|---------|
| `Visible` | `Control.Visible` | Skip hidden controls |
| `Enabled` | `Control.Enabled` | Map to `readOnly` (inverted) |
| `Locked` | `Control.Locked` | Map to `readOnly` |
| `EnterKeyBehavior` | `Control.EnterKeyBehavior` | Detect textarea |
| `ScrollBars` | `Control.ScrollBars` | Detect textarea |
| `Format` | `Control.Format` | Detect currency, date format |
| `DecimalPlaces` | `Control.DecimalPlaces` | Currency precision |

#### Combo/List Box Properties

| Property | COM Source | Purpose |
|----------|-----------|---------|
| `RowSource` | `Control.RowSource` | Option data source |
| `RowSourceType` | `Control.RowSourceType` | `Table/Query`, `Value List`, or `Field List` |
| `ColumnCount` | `Control.ColumnCount` | Multi-column combo detection |
| `BoundColumn` | `Control.BoundColumn` | Which column provides the stored value |
| `ColumnWidths` | `Control.ColumnWidths` | Identify display vs. hidden columns (0-width = hidden) |

#### Option Group Properties

| Property | COM Source | Purpose |
|----------|-----------|---------|
| `OptionValue` | `Control.OptionValue` | The value for each option button in a group |
| Child controls | `Control.Controls` enumeration | Get option button labels and values |

#### Label Association

| Property | Source | Purpose |
|----------|--------|---------|
| `AssociatedLabelCaption` | `Control.Controls(0).Caption` or spatial proximity | Field label text |

#### Tag Property

| Property | COM Source | Purpose |
|----------|-----------|---------|
| `Tag` | `Control.Tag` | Designer overrides and annotations |

---

## Layout Analysis Algorithm

### Step 1: Collect and Filter Controls

1. Open the form in design view (`acDesign = 1`).
2. Read form-level properties: `RecordSource`, `DefaultView`, `InsideWidth`, `InsideHeight`, `Caption`.
3. Enumerate all controls, reading spatial + display + type-specific properties with per-property try/catch.
4. Filter out: invisible controls (`Visible = False`), decorative controls (lines, rectangles, images, page breaks), command buttons, unbound/bound object frames.
5. Filter out labels that are associated with a field control (they become the field's `fieldLabel`). Standalone labels with large font or bold formatting are kept as potential section headers.

### Step 2: Identify Sections

1. **Tab controls** create explicit section boundaries. For each tab control:
   - Enumerate pages and the controls on each page.
   - Apply the single-tab convention (repeating vs. standard based on `Tag`).
   - Multi-tab controls become `tabbed` sections with one tab per page.
   - Multi-tab controls also become parent navigation groups, with each page emitted as a child group targeting the page's first input by `TabIndex`.

2. **Controls outside tab controls** are grouped into sections by:
   - Standalone label heuristic: a bold or larger-font label that spans a significant width (> 50% of form width) and has no associated field control is treated as a section header. Controls below it (by Top position) until the next section header belong to that section.
   - If no section headers are detected, all non-tab controls go into a single "General" section.
   - If a section or control has `Tag` containing `nav-group`, emit a navigation group for it using the supplied label.

### Step 3: Order Fields Within Sections

1. Sort controls by `Top` (primary), then `Left` (secondary).
2. Detect same-row fields: controls whose `Top` values are within a tolerance (e.g., 100 twips ≈ 1/14 inch) are on the same row. Same-row fields are ordered by `Left`.
3. Within a row, if `TabIndex` is available and consistent, use it as the ordering tiebreaker.
4. The lowest `TabIndex` input in each navigation group becomes that group's focus target in emitted JSON.

### Step 4: Resolve Options for Dropdown/Radio Fields

For combo boxes and list boxes:

1. If `RowSourceType = "Value List"`: parse the semicolon-delimited `RowSource` string directly into options. Handle multi-column value lists (values alternate: `value1;label1;value2;label2;...` when `ColumnCount = 2`).
2. If `RowSourceType = "Table/Query"`: attempt to resolve the options by:
   - Opening the database via OleDb.
   - Running `SELECT` on the `RowSource` table/query.
   - Using `BoundColumn` for the value and the first visible column (non-zero width in `ColumnWidths`) for the label.
   - Cap at 500 rows — if the source has more, emit an INFO message suggesting the designer use a different control pattern.
3. If resolution fails, emit a WARN message and create the dropdown with an empty options array and a `helpText` noting the options could not be resolved.

For option groups:

1. Enumerate child controls (option buttons and their associated labels).
2. Map `OptionValue` → `value` and the label caption → `label`.

### Step 5: Map Validation Rules

1. **Access `ValidationRule`** — translate common Access expression patterns:
   - `Is Not Null` → `required: true`
   - `>0` or `>=1` → `min: 0` or `min: 1`
   - `Between X And Y` → `min: X, max: Y`
   - `Like "?????"` → `minLength/maxLength` based on `?` count
   - Other expressions → `customRule` with the Access expression as a comment in `customRuleMessage`

2. **Access `InputMask`** — translate Access mask characters to the schema's mask format:
   - `0` (required digit) → `#`
   - `9` (optional digit) → `#` (with note)
   - `L` (required letter) → `A`
   - `?` (optional letter) → `A` (with note)
   - Literal characters pass through

3. **Heuristic inference** — apply the name-based and format-based rules from the mapping table above.

### Step 6: Emit .form.json

1. Assemble the top-level form structure with `formTitle` from the form's `Caption` property (or form name as fallback).
2. Populate sections with ordered fields.
3. Populate navigation metadata for repeating sections, tabbed pages, and any Tag-defined navigation groups.
4. Set `createdBy: "AccessFormJson.Extractor"`, `createdDate` to current timestamp, `status: "blank"`.
5. Serialize to JSON with `WriteIndented = true`.
6. Write to `<output-dir>/<form-name>.form.json`.

---

## CLI Interface

```
AccessFormJson.Extractor --input <path-to-accdb> --output <output-directory> [options]

Options:
  --input, -i       Path to the .accdb file (required)
  --output, -o      Output directory for .form.json files (required, created if missing)
  --forms           Comma-separated list of form names to extract (default: all)
  --skip-forms      Comma-separated list of form names to skip
  --verbose, -v     Show detailed property extraction logging
  --dry-run         Analyze forms and print INFO/WARN messages without writing files
  --help, -h        Show help
```

### Output

The CLI prints a structured log to stdout:

```
AccessFormJson Extractor v1.0
Input: C:\databases\Northwind.accdb
Output: ./forms/

[1/5] Processing form 'frmCustomers'...
  INFO: Field 'txtEmail' inferred as email based on field name.
  INFO: Field 'txtPhone' inferred as phone based on field name.
  INFO: Tab control 'tabDetails' has a single tab ('Addresses').
        Treating as a repeating section.
        To treat as a regular section, set the Tag property to
        "non-repeated" on the tab control or the tab page.
  INFO: Combo box 'cboCountry' — resolved 195 options from table 'tblCountries'.
  WARN: Combo box 'cboRegion' — RowSource query 'qryRegionsByCountry' has a
        parameter dependency. Options could not be resolved. The dropdown will
        have an empty options list.
  → Wrote frmCustomers.form.json (3 sections, 14 fields)

[2/5] Processing form 'frmOrders'...
  ...

Extraction complete: 5 forms → 5 .form.json files
  12 INFO messages, 2 WARN messages
  See --verbose for detailed property logs
```

---

## Session Plan

### Session 1 of 3: Contract Models & Enhanced COM Extraction

**Steps:**
1. Create `src/AccessFormJson.Contracts/Models/FormDefinition.cs` — the C# model classes that mirror the JSON form schema: `FormDefinition`, `FormSection`, `FormTab`, `FormField`, `FieldOption`, `ValidationRules`, `VisibilityCondition`. Include `System.Text.Json` serialization attributes with camelCase naming.
2. Create `src/AccessFormJson.Contracts/Models/ExtractionModels.cs` — the extended extraction models used internally during COM inspection: `ExtractedForm`, `ExtractedControl` (extending the property set from the original `FormControlInfo` with all spatial, display, combo box, option group, and tag properties listed in this spec).
3. Create `src/AccessFormJson.Extractor/Extraction/FormComInspector.cs` — the COM extraction class that:
   - Opens an Access database via `Access.Application` COM (pattern from existing `ComAutomationInspector.Open`).
   - Enumerates forms (pattern from existing `ComAutomationInspector.EnrichForms`).
   - Opens each form in design view and reads all control properties listed in this spec (spatial, display, combo/list box, option group, label association, tag).
   - Uses per-property try/catch for every COM property read (established pattern).
   - Reads form-level properties (Caption, DefaultView, InsideWidth, InsideHeight, RecordSource).
   - Returns a list of `ExtractedForm` objects with their `ExtractedControl` children.
4. Create `src/AccessFormJson.Extractor/Extraction/OptionResolver.cs` — resolves combo/list box options:
   - ValueList parsing (semicolon-delimited, respecting ColumnCount and BoundColumn).
   - Table/Query resolution via OleDb connection to the same .accdb file.
   - Handles the 500-row cap and error cases.
5. Add project references: Extractor → Contracts.
6. Build succeeds: `dotnet build`.

**Creates:** `src/AccessFormJson.Contracts/Models/FormDefinition.cs`, `src/AccessFormJson.Contracts/Models/ExtractionModels.cs`, `src/AccessFormJson.Extractor/Extraction/FormComInspector.cs`, `src/AccessFormJson.Extractor/Extraction/OptionResolver.cs`
**Touches:** `src/AccessFormJson.Contracts/AccessFormJson.Contracts.csproj` (if dependencies needed), `src/AccessFormJson.Extractor/AccessFormJson.Extractor.csproj` (project reference)
**Ends with:** `dotnet build` succeeds; `FormComInspector` compiles with full property extraction; `OptionResolver` compiles with ValueList and OleDb resolution
**Progress keys:** `session-1/contract-models`, `session-1/extraction-models`, `session-1/form-inspector`, `session-1/option-resolver`, `session-1/build`

### Session 2 of 3: Layout Analysis, Convention Engine & Schema Mapping

**Steps:**
1. Create `src/AccessFormJson.Extractor/Analysis/LayoutAnalyzer.cs` — implements the layout analysis algorithm:
   - Control filtering (remove invisible, decorative, buttons, labels associated with fields).
   - Section identification from tab controls (single-tab convention, multi-tab mapping).
   - Section identification from standalone labels (bold/large font heuristic).
   - Default "General" section fallback.
   - Field ordering within sections (Top → Left → TabIndex).
   - Same-row detection with tolerance.
   - Navigation-group detection for repeating sections, multi-page tab controls, and `nav-group` Tag annotations, with lowest-`TabIndex` focus target selection.
2. Create `src/AccessFormJson.Extractor/Analysis/ConventionEngine.cs` — implements the convention-based inference:
   - Control type → field type mapping (the full mapping table from this spec).
   - Textarea detection (EnterKeyBehavior, ScrollBars, Height threshold).
   - Field name heuristics (email, phone, currency).
   - Format-based heuristics (Currency format, date format).
   - Tag property parsing (`key=value;key2=value2` and value-less keys).
   - Tag overrides applied after heuristic inference.
   - Tag parsing for `nav-group` and `nav-parent`.
3. Create `src/AccessFormJson.Extractor/Analysis/ValidationMapper.cs` — translates Access validation constructs to JSON schema validation:
   - `ValidationRule` expression parsing (Is Not Null, comparisons, Between, Like).
   - `InputMask` character translation.
   - Required field inference (from ValidationRule `Is Not Null` or Tag override).
4. Create `src/AccessFormJson.Extractor/Analysis/LabelAssociator.cs` — resolves field labels:
   - Primary: `Control.Controls(0).Caption` (Access paired label).
   - Fallback: spatial proximity — find the nearest label control that is immediately left of or above the field within a threshold distance.
   - Final fallback: use the control name with spaces inserted at camelCase boundaries.
5. Create `src/AccessFormJson.Extractor/Analysis/InfoMessageCollector.cs` — collects and formats INFO/WARN messages:
   - Each convention application or heuristic inference generates an `InfoMessage { Level, FormName, ControlName, Message }`.
   - Messages are accumulated per form and printed to stdout.
   - `--verbose` flag adds detailed property-level logging.
6. Build succeeds: `dotnet build`.

**Creates:** `src/AccessFormJson.Extractor/Analysis/LayoutAnalyzer.cs`, `src/AccessFormJson.Extractor/Analysis/ConventionEngine.cs`, `src/AccessFormJson.Extractor/Analysis/ValidationMapper.cs`, `src/AccessFormJson.Extractor/Analysis/LabelAssociator.cs`, `src/AccessFormJson.Extractor/Analysis/InfoMessageCollector.cs`
**Touches:** None
**Ends with:** `dotnet build` succeeds; all analysis classes compile; convention engine handles all mapping table entries; validation mapper handles common Access patterns
**Progress keys:** `session-2/layout-analyzer`, `session-2/convention-engine`, `session-2/validation-mapper`, `session-2/label-associator`, `session-2/info-messages`, `session-2/build`

### Session 3 of 3: CLI Assembly, JSON Emission & Documentation

**Steps:**
1. Create `src/AccessFormJson.Extractor/Generation/FormJsonEmitter.cs` — transforms the analysis output into `FormDefinition` contract models and serializes to JSON:
   - Maps `ExtractedForm` + layout analysis results → `FormDefinition` with sections and fields.
   - Handles repeating section data structure (empty `rows` array with field definitions).
   - Handles tabbed section structure.
   - Emits navigation metadata so the renderer can build a left panel and focus the lowest-tab-order field in each group.
   - Sets metadata fields (formTitle, createdBy, createdDate, status).
   - Serializes with `System.Text.Json`, `WriteIndented = true`, camelCase naming.
2. Update `src/AccessFormJson.Extractor/Program.cs` — implement the full CLI:
   - Argument parsing (--input, --output, --forms, --skip-forms, --verbose, --dry-run).
   - Orchestration: open database → enumerate forms → extract → analyze → emit.
   - Print structured log output (form count, info/warn message counts).
   - Error handling: COM not available, database not found, form open failures.
   - Exit codes: 0 = success, 1 = partial success (some forms failed), 2 = total failure.
3. Create `renderer/samples/northwind-customers.form.json` — a hand-crafted sample that represents what the extractor would produce from a typical Access Customers form. Include: standard sections, dropdown with resolved options, inferred email and phone field types, textarea for notes, required field validation.
4. Verify the hand-crafted sample opens correctly in the renderer.
5. Create `src/AccessFormJson.Extractor/README.md` — CLI usage documentation:
   - Installation and prerequisites (Windows, Access or Access Runtime installed).
   - Command-line reference with examples.
   - Tag property convention reference table.
   - Troubleshooting: common COM errors and resolution steps.
6. Update the repository root `README.md` with the complete project overview now that all three parts are built.
7. Build succeeds: `dotnet build`.

**Creates:** `src/AccessFormJson.Extractor/Generation/FormJsonEmitter.cs`, `renderer/samples/northwind-customers.form.json`, `src/AccessFormJson.Extractor/README.md`
**Touches:** `src/AccessFormJson.Extractor/Program.cs`, `README.md` (root)
**Ends with:** `dotnet build` succeeds; CLI compiles with full argument parsing and orchestration; hand-crafted sample opens in renderer; documentation is complete
**Progress keys:** `session-3/json-emitter`, `session-3/cli-program`, `session-3/northwind-sample`, `session-3/renderer-test`, `session-3/extractor-readme`, `session-3/root-readme`, `session-3/build`

---

## Code Style

- **Namespace:** `AccessFormJson.Contracts.Models` for shared types; `AccessFormJson.Extractor.Extraction` for COM inspection; `AccessFormJson.Extractor.Analysis` for layout/convention logic; `AccessFormJson.Extractor.Generation` for JSON emission
- **Naming:** PascalCase for public members, `_camelCase` for private fields
- **Async:** Not used — COM interop is synchronous
- **Null safety:** Nullable reference types enabled. Check nulls defensively.
- **COM interop:** Every COM property read is wrapped in individual try/catch (consistent with existing `ComAutomationInspector` pattern). Never assume a property exists — Access controls vary by type.
- **JSON serialization:** Use `System.Text.Json` with `JsonPropertyName` attributes for contract models. Use `JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase }`
- **Logging:** Console.WriteLine with `[INFO]`, `[WARN]`, `[ERROR]` prefixes matching the existing inspector pattern

## Testing

The extractor requires Microsoft Access (or Access Runtime) installed on Windows for COM automation. Testing is performed by:

1. Building the solution: `dotnet build`
2. Running the extractor against a test `.accdb` file with known forms
3. Validating the output `.form.json` files against the JSON schema
4. Opening the output files in the HTML renderer to verify they render correctly

```bash
# Build
dotnet build

# Run extractor (requires Access on Windows)
dotnet run --project src/AccessFormJson.Extractor -- \
    --input "path/to/test.accdb" --output "./forms/"

# Dry run (analysis only, no file output)
dotnet run --project src/AccessFormJson.Extractor -- \
    --input "path/to/test.accdb" --output "./forms/" --dry-run --verbose

# Validate output against schema
ajv validate -s schemas/form-schema.json -d "forms/*.form.json"
```
