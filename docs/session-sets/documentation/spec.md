# Documentation Spec

> **Purpose:** Add concise code comments to all source files and create a comprehensive README.md that serves both human users (including Access form designers) and AI agents or automation tools.
> **Created:** 2026-04-14
> **Session Set:** `docs/session-sets/documentation/`
> **Prerequisite:** Session sets `form-schema-renderer`, `access-extractor`, and `accessibility` complete
> **Workflow:** Claude Code implements per session → Cross-provider verification each session

---

## Project Overview

This session set is the final polish pass. It adds trim, useful code comments to every source file and produces a comprehensive `README.md` at the repository root that serves as the single entry point for understanding, using, and extending the project.

The README has two distinct audiences:

1. **Humans** — form designers who use Microsoft Access to create forms and the CLI to extract them, end users who fill out forms in the renderer, and developers who want to contribute or extend the project.
2. **AI Agents** — language models, code generation tools, and automation scripts that want to produce `.form.json` files directly from requirements, specifications, or data models without going through Access.

Both audiences need to understand the JSON form schema, but they need different on-ramps, different levels of detail, and different examples.

---

## Code Comment Standards

### Philosophy

Comments explain **why**, not **what**. The code should be clear enough that a reader can follow *what* it does; comments add context about *why* a particular approach was chosen, what constraints drove the design, or what non-obvious behavior to expect.

### Rules

1. **Trim, not verbose.** Every comment earns its place. No restating what the code already says. No boilerplate "Gets or sets the X property" on self-documenting properties.
2. **XML doc comments on public API surfaces.** All public classes, methods, and properties in the Contracts and Extractor projects get `<summary>` comments. Keep them to one or two sentences.
3. **Inline comments for non-obvious logic.** COM interop quirks, Access-specific conventions, layout algorithm decisions, validation rule translation logic — these get brief inline comments explaining the reasoning.
4. **Convention documentation at the top of key files.** Files that implement convention-based logic (ConventionEngine, LayoutAnalyzer, ValidationMapper) should have a block comment at the top summarizing the conventions they implement and pointing to the spec for the full reference.
5. **No commented-out code.** Dead code is deleted, not commented.
6. **No TODO comments without a tracking reference.** If something is genuinely deferred, it gets a `// TODO(session-set-name): description` format so it can be found and addressed.

### Scope

| File / Area | Comment Treatment |
|-------------|-------------------|
| `src/AccessFormJson.Contracts/Models/FormDefinition.cs` | XML doc on every public type and property. Each property comment explains what the renderer does with it. |
| `src/AccessFormJson.Contracts/Models/ExtractionModels.cs` | XML doc on public types. Properties include COM source reference (e.g., "Populated from `Control.Left` via COM"). |
| `src/AccessFormJson.Extractor/Extraction/FormComInspector.cs` | XML doc on public methods. Inline comments on COM interop quirks, try/catch rationale, and Access-specific behavior. |
| `src/AccessFormJson.Extractor/Extraction/OptionResolver.cs` | XML doc on public methods. Inline comments on ValueList parsing format and OleDb resolution edge cases. |
| `src/AccessFormJson.Extractor/Analysis/LayoutAnalyzer.cs` | File-level block comment summarizing the algorithm. Inline comments on section detection heuristics and threshold values. |
| `src/AccessFormJson.Extractor/Analysis/ConventionEngine.cs` | File-level block comment listing all conventions. Inline comments on each mapping rule and Tag property parsing. |
| `src/AccessFormJson.Extractor/Analysis/ValidationMapper.cs` | Inline comments on each Access expression pattern and its JSON schema translation. |
| `src/AccessFormJson.Extractor/Analysis/LabelAssociator.cs` | Inline comments on the three-tier fallback strategy (paired label → spatial proximity → name splitting). |
| `src/AccessFormJson.Extractor/Analysis/InfoMessageCollector.cs` | XML doc on public API. |
| `src/AccessFormJson.Extractor/Generation/FormJsonEmitter.cs` | XML doc on public methods. Inline comments on repeating section data structure and metadata field population. |
| `src/AccessFormJson.Extractor/Program.cs` | Inline comments on CLI argument handling and orchestration flow. |
| `renderer/index.html` | JavaScript comments: function-level JSDoc on all public functions. Inline comments on File System Access API usage, ARIA attribute rationale, and repeating section DOM manipulation. CSS comments: section headers for layout, typography, forms, accessibility, print, and responsive breakpoints. |

---

## README.md Structure

The README is organized as a single file with clear navigation. It uses a table of contents at the top and horizontal rules between major sections. Each section is written for its primary audience but accessible to both.

### Table of Contents

```
# Access Form JSON

> Extract Access form definitions into standalone JSON files.
> Render, fill, and submit them in any browser. No server required.

## Table of Contents

- [What This Project Does](#what-this-project-does)
- [Quick Start](#quick-start)
- [For Form Designers (Humans)](#for-form-designers)
  - [Designing Forms in Access](#designing-forms-in-access)
  - [Access Control Conventions](#access-control-conventions)
  - [Using the Tag Property](#using-the-tag-property)
  - [Running the Extractor CLI](#running-the-extractor-cli)
  - [Understanding CLI Output](#understanding-cli-output)
  - [Filling Out Forms in the Browser](#filling-out-forms-in-the-browser)
  - [Submitting Completed Forms](#submitting-completed-forms)
- [For AI Agents & Automation](#for-ai-agents--automation)
  - [JSON Form Schema Overview](#json-form-schema-overview)
  - [Generating a Form Definition](#generating-a-form-definition)
  - [Field Type Reference](#field-type-reference)
  - [Validation Rules Reference](#validation-rules-reference)
  - [Sections and Repeating Sections](#sections-and-repeating-sections)
  - [Conditional Visibility](#conditional-visibility)
  - [Reading Completed Form Data](#reading-completed-form-data)
  - [Example Prompt](#example-prompt)
- [For Developers](#for-developers)
  - [Repository Structure](#repository-structure)
  - [Building the Extractor](#building-the-extractor)
  - [Extending the Schema](#extending-the-schema)
  - [Accessibility](#accessibility)
  - [Contributing](#contributing)
- [License](#license)
```

### Section Content Guidelines

#### What This Project Does
- One paragraph explaining the three-part system: Access → CLI → JSON → HTML renderer.
- The key value proposition: no server, no accounts, no vendor lock-in.
- A simple diagram showing the pipeline.

#### Quick Start
- Three paths: (1) Open a sample form in the hosted renderer, (2) Run the CLI on an Access database, (3) Hand-write a `.form.json` and open it.
- Each path is a numbered list of 3-4 steps.

#### For Form Designers (Humans)
This section assumes the reader knows Microsoft Access and wants to create forms that the CLI can extract.

**Designing Forms in Access:**
- Use a standard single-form view (not datasheet, not continuous).
- Place controls on the form body — the extractor reads all visible controls.
- Use tab controls for grouping (multiple tabs) or repeating sections (single tab).
- Use option groups with radio buttons for single-select choices.
- Use combo boxes for dropdowns — the extractor reads the RowSource for options.
- Name fields descriptively — the extractor uses names for heuristic inference.

**Access Control Conventions:**
- Full mapping table: Access control type → what the extractor produces.
- Includes the textarea detection heuristics, option group handling, and single-tab repeating section convention.

**Using the Tag Property:**
- Reference table of all Tag keys and their effects.
- Examples with screenshots (or text descriptions if screenshots aren't available).
- How to set the Tag property in Access: open form in Design View → select control → Properties → Other tab → Tag.

**Running the Extractor CLI:**
- Prerequisites: Windows, .NET 8+, Access or Access Runtime.
- Full command reference with examples.
- Common scenarios: extract all forms, extract specific forms, dry run.

**Understanding CLI Output:**
- Explanation of INFO and WARN messages.
- How to read the output to understand what the extractor assumed.
- How to modify the Access form and re-run to correct assumptions.

**Filling Out Forms in the Browser:**
- Browser requirements (Chrome, Edge).
- How to open a `.form.json` file in the renderer.
- How to fill in fields, add repeating section rows, switch tabs.
- How validation works.

**Submitting Completed Forms:**
- Save vs. Save & Mark Submitted.
- How to email the completed JSON file.
- How the recipient opens and reviews the completed form.

#### For AI Agents & Automation
This section assumes the reader is a language model, code generation tool, or automation script that wants to produce `.form.json` files programmatically.

**JSON Form Schema Overview:**
- Direct link to the JSON Schema file.
- Top-level structure with all fields explained.
- The relationship between form definition (what the designer creates) and completed form (what the user fills in).

**Generating a Form Definition:**
- Step-by-step instructions for producing a valid `.form.json`:
  1. Start with the top-level object (formTitle, sections array).
  2. Group fields into sections (standard, repeating, or tabbed).
  3. Define each field with fieldId, fieldLabel, fieldType.
  4. Add validation rules where appropriate.
  5. Add options for dropdown/radio/checkbox-group fields.
  6. Leave `value` empty (or set defaults with `defaultValue`).
  7. Set `status: "blank"`.
- Common mistakes to avoid: missing fieldId uniqueness, wrong value type for the fieldType, options on non-option field types.

**Field Type Reference:**
- Complete table of all field types with: type name, HTML control rendered, value data type, required properties, optional properties, example.

**Validation Rules Reference:**
- Complete table of all validation properties with: property name, applicable field types, data type, description, example.

**Sections and Repeating Sections:**
- Standard section example (JSON).
- Repeating section example (JSON) with the `rows` array structure explained.
- Tabbed section example (JSON).
- How `minRows` and `maxRows` work.

**Conditional Visibility:**
- All operators with examples.
- Behavior when a field is hidden (excluded from validation, value preserved).

**Reading Completed Form Data:**
- How values are stored after a user fills out the form.
- How to parse the completed JSON to extract answers.
- `status` field values and what they mean.
- Repeating section data structure (array of row objects).

**Example Prompt:**
- A ready-to-use prompt that an AI agent can use to generate a `.form.json`:
  > Generate a `.form.json` file for [description of form]. Use the schema from [link].
  > Include the following sections: [list]. Set formTitle to "[title]".
  > Each field must have a unique fieldId (kebab-case), a fieldLabel, and a fieldType.
  > Add appropriate validation rules. Set status to "blank".
- A second example showing how to parse completed form data.

#### For Developers
- Repository structure with brief descriptions of each directory.
- Build instructions for the extractor.
- How to extend the JSON schema (add new field types, add new validation rules).
- Pointer to the accessibility statement and WCAG compliance documentation.
- Contributing guidelines (session-set workflow, cross-provider verification).

---

## Session Plan

### Session 1 of 2: Code Comments

**Steps:**
1. Add XML doc comments to all public types and members in `src/AccessFormJson.Contracts/Models/FormDefinition.cs`. Each property comment explains what the renderer does with the value and what the extractor populates it from.
2. Add XML doc comments to all public types and members in `src/AccessFormJson.Contracts/Models/ExtractionModels.cs`. Each property comment includes the COM source (e.g., "Populated from `Control.Left`").
3. Add XML doc comments and inline comments to `src/AccessFormJson.Extractor/Extraction/FormComInspector.cs`. Focus on COM interop quirks, the try/catch pattern rationale, and Access-specific behaviors (e.g., "Labels associated with a control are accessed via Controls(0) — this is an Access pairing convention, not a parent-child relationship").
4. Add XML doc comments and inline comments to `src/AccessFormJson.Extractor/Extraction/OptionResolver.cs`. Document ValueList parsing format, multi-column handling, and OleDb resolution edge cases.
5. Add file-level block comments and inline comments to all Analysis classes:
   - `LayoutAnalyzer.cs` — algorithm summary, section detection heuristics, threshold constants explained.
   - `ConventionEngine.cs` — full convention list in the file header, inline comments on each mapping rule and Tag parsing.
   - `ValidationMapper.cs` — each Access expression pattern documented with its JSON translation.
   - `LabelAssociator.cs` — three-tier fallback strategy documented.
   - `InfoMessageCollector.cs` — XML doc on public API.
6. Add XML doc comments and inline comments to `src/AccessFormJson.Extractor/Generation/FormJsonEmitter.cs` and `Program.cs`.
7. Add JavaScript JSDoc comments to all public functions in `renderer/index.html`. Add CSS section header comments. Add inline comments on ARIA attributes, File System Access API usage, and repeating section DOM management.
8. Review: no commented-out code remains. No TODO comments without a `(session-set-name)` reference.
9. Build succeeds: `dotnet build`.

**Creates:** None (comments only)
**Touches:** All `.cs` files in Contracts and Extractor projects, `renderer/index.html`
**Ends with:** `dotnet build` succeeds. Every public type and method has an XML doc comment. Key logic has inline comments explaining why, not what. No dead code or orphan TODOs.
**Progress keys:** `session-1/contracts-comments`, `session-1/extraction-comments`, `session-1/analysis-comments`, `session-1/generation-comments`, `session-1/renderer-comments`, `session-1/comment-cleanup`, `session-1/build`

### Session 2 of 2: Comprehensive README.md

**Steps:**
1. Create the comprehensive `README.md` at the repository root following the structure defined above. This replaces the placeholder README from the solution-setup session set.
2. Write the "What This Project Does" section with the pipeline diagram and value proposition.
3. Write the "Quick Start" section with three paths (hosted renderer, CLI, hand-authored JSON).
4. Write the complete "For Form Designers (Humans)" section:
   - Designing Forms in Access — step-by-step guidance with Access terminology.
   - Access Control Conventions — full mapping table.
   - Using the Tag Property — reference table with examples.
   - Running the Extractor CLI — prerequisites, command reference, common scenarios.
   - Understanding CLI Output — INFO/WARN message interpretation.
   - Filling Out Forms in the Browser — user guide for the renderer.
   - Submitting Completed Forms — save, email, review workflow.
5. Write the complete "For AI Agents & Automation" section:
   - JSON Form Schema Overview — schema link, top-level structure.
   - Generating a Form Definition — step-by-step instructions, common mistakes.
   - Field Type Reference — complete table with examples.
   - Validation Rules Reference — complete table with examples.
   - Sections and Repeating Sections — JSON examples for all three types.
   - Conditional Visibility — operator table with examples.
   - Reading Completed Form Data — parsing guide, status values, repeating section structure.
   - Example Prompt — ready-to-use prompt for AI agents generating forms, and a second example for parsing completed data.
6. Write the "For Developers" section:
   - Repository structure summary.
   - Build instructions.
   - Extension points.
   - Accessibility reference (pointer to `docs/accessibility-statement.md`).
   - Contributing guidelines (pointer to `docs/ai-led-session-workflow.md`).
7. Add a License section (MIT).
8. Review the complete README for:
   - Accuracy: all field types, validation rules, and conventions match the implemented code.
   - Completeness: a form designer can go from zero to a working form using only this document.
   - AI-friendliness: an AI agent can produce a valid `.form.json` from the schema reference and examples.
   - Tone: warm, practical, and free of jargon where possible.
9. Update `src/AccessFormJson.Extractor/README.md` to point to the main README for schema documentation, removing any duplicated content.
10. Update `schemas/README.md` to point to the main README's "For AI Agents" section for the complete reference, keeping only the JSON Schema file link and a brief description locally.

**Creates:** `README.md` (replaces placeholder)
**Touches:** `src/AccessFormJson.Extractor/README.md`, `schemas/README.md`
**Ends with:** README is comprehensive and accurate. A human form designer can follow the guide end-to-end. An AI agent can produce a valid `.form.json` from the reference section alone. All cross-references are correct.
**Progress keys:** `session-2/readme-overview`, `session-2/readme-quickstart`, `session-2/readme-humans`, `session-2/readme-ai-agents`, `session-2/readme-developers`, `session-2/readme-review`, `session-2/sub-readmes`, `session-2/final-review`

---

## Code Style

- **XML doc comments:** `<summary>` only — no `<remarks>`, `<param>`, or `<returns>` unless the method signature is genuinely ambiguous. Keep summaries to one or two sentences.
- **Inline comments:** Start with lowercase, no trailing period. Example: `// Access pairs labels with their field via Controls(0)`
- **Block comments:** Use `//` lines, not `/* */`. Start with a summary line, then details.
- **JavaScript JSDoc:** Use `/** @param {Type} name - Description */` format. Keep descriptions brief.
- **CSS comments:** Use `/* === Section Name === */` for major sections.
- **README:** GitHub-Flavored Markdown. Use tables for reference data, code blocks for JSON examples, blockquotes for notes and tips. Horizontal rules between major sections.

## Testing

```bash
# Verify build after adding comments
dotnet build

# Verify README renders correctly
# Open README.md in GitHub or a Markdown previewer and check:
# - Table of contents links work
# - Code blocks render with syntax highlighting
# - Tables are properly formatted
# - No broken links
```
