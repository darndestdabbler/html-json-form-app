# Solution Setup Spec

> **Purpose:** Create the git repository, solution structure, and AI workflow infrastructure for the Access Form-to-JSON project.
> **Created:** 2026-04-14
> **Session Set:** `docs/session-sets/solution-setup/`
> **Prerequisite:** None (this is the first session set)
> **Workflow:** Claude Code implements per session → Cross-provider verification each session

---

## Project Overview

This session set bootstraps the `access-form-json` project — a tool that extracts form definitions from Microsoft Access databases and emits standalone JSON files that can be rendered, filled, and submitted using a single-file HTML application. No backend, no accounts, no vendor lock-in.

The project has three main deliverables (built in subsequent session sets):

1. **JSON Form Schema** — a well-defined JSON schema describing arbitrary forms with fields, sections, repeating sections, validation rules, and submission metadata.
2. **HTML Form Renderer** — a single-file HTML application that loads a `.form.json` file, renders the form with appropriate controls, validates input, and allows the user to save or submit the completed form.
3. **Access Form Extractor CLI** — a .NET CLI tool that reads Access `.accdb` form definitions via COM automation, applies layout analysis and convention-based inference, and emits `.form.json` files conforming to the schema.

This session set creates the repository, copies the AI-led session workflow infrastructure from an existing project, and establishes the orchestrator instruction files.

### Repository Structure (Target)

```
access-form-json/
├── .gitignore
├── README.md
├── CLAUDE.md
├── AGENTS.md
├── GEMINI.md
├── access-form-json.sln
├── ai-router/                          # Copied from ../dabbler-demo/ai-router/
│   ├── __init__.py
│   ├── router.py
│   ├── session_log.py
│   ├── state.py
│   └── router-config.yaml
├── docs/
│   ├── ai-led-session-workflow.md      # Copied from ../dabbler-demo/docs/
│   └── session-sets/
│       ├── solution-setup/
│       │   └── spec.md                 # This spec
│       ├── form-schema-renderer/
│       │   └── spec.md
│       └── access-extractor/
│           └── spec.md
├── src/
│   ├── AccessFormJson.Extractor/       # .NET console app (created in later session set)
│   ├── AccessFormJson.Contracts/       # Shared models (created in later session set)
│   └── AccessFormJson.Discovery/       # Existing inspectors, copied and adapted
│       └── Inspectors/
├── renderer/
│   ├── index.html                      # Single-file HTML form renderer
│   └── sample.form.json               # Example form definition
└── schemas/
    └── form-schema.json               # JSON Schema for .form.json files
```

### Files Copied from Existing Projects

The following files are copied from `../dabbler-demo/` (or the appropriate sibling project directory) and adapted for this project:

| Source | Destination | Adaptation |
|--------|-------------|------------|
| `ai-router/` (entire directory) | `ai-router/` | Update `router-config.yaml` session set paths |
| `docs/ai-led-session-workflow.md` | `docs/ai-led-session-workflow.md` | No changes needed |
| `CLAUDE.md` | `CLAUDE.md` | Rewrite project overview section |
| `AGENTS.md` | `AGENTS.md` | Rewrite project overview section |
| `GEMINI.md` | `GEMINI.md` | Rewrite project overview section |

The following files are provided by the human and placed into the solution:

| Source | Destination | Purpose |
|--------|-------------|---------|
| `ComAutomationInspector.cs` | `src/AccessFormJson.Discovery/Inspectors/` | COM-based Access extraction (reference/adaptation) |
| `MsysObjectsInspector.cs` | `src/AccessFormJson.Discovery/Inspectors/` | MSysObjects enumeration (reference/adaptation) |
| `OleDbSchemaInspector.cs` | `src/AccessFormJson.Discovery/Inspectors/` | OleDb schema extraction (reference/adaptation) |
| `MetadataDbBuilder.cs` | `src/AccessFormJson.Discovery/` | SQLite metadata DB creation (reference) |
| `MetadataPopulator.cs` | `src/AccessFormJson.Discovery/` | Metadata population (reference) |
| `AccessInventory.cs` | `src/AccessFormJson.Discovery/Models/` | In-memory model for extracted metadata |
| `metadata-schema.sql` | `src/AccessFormJson.Discovery/` | SQLite schema (reference) |

These files will not compile immediately — they reference namespaces and dependencies from the original project. They are placed here as reference material for the Access Extractor session set, which will adapt them to the new namespace and extend them with form-specific properties.

---

## Session Plan

### Session 1 of 2: Repository, Workflow Infrastructure & Solution Scaffold

**Steps:**
1. Create the git repository with `git init` in the project root.
2. Create `.gitignore` for .NET, Python, Node.js (covers all three parts of the project).
3. Copy `ai-router/` directory from `../dabbler-demo/ai-router/`. Update `router-config.yaml` to reference `docs/session-sets/` paths for this project.
4. Copy `docs/ai-led-session-workflow.md` from `../dabbler-demo/docs/`.
5. Create the `docs/session-sets/` directory structure with subdirectories for all three session sets: `solution-setup/`, `form-schema-renderer/`, `access-extractor/`. Place spec files (provided by the human) in each.
6. Create `access-form-json.sln` solution file.
7. Create `src/AccessFormJson.Contracts/` as a .NET class library project (`AccessFormJson.Contracts.csproj`). This will hold shared models and the JSON schema types. Add a placeholder `FormDefinition.cs` with a namespace declaration and a TODO comment.
8. Create `src/AccessFormJson.Extractor/` as a .NET console application project (`AccessFormJson.Extractor.csproj`). Add project reference to `AccessFormJson.Contracts`. Add a placeholder `Program.cs` with a basic CLI entry point.
9. Create `src/AccessFormJson.Discovery/` as a .NET class library project (`AccessFormJson.Discovery.csproj`). Copy the reference files provided by the human into the appropriate subdirectories (see table above). These files will not compile — add a `README.md` in this project explaining they are reference material from the `Dabbler.Discovery` project.
10. Add all three projects to the solution file.
11. Create `renderer/` directory with an empty `index.html` placeholder and a `README.md` explaining the renderer will be built in the form-schema-renderer session set.
12. Create `schemas/` directory with an empty `form-schema.json` placeholder.
13. Verify that `dotnet build` succeeds for the Contracts and Extractor projects (Discovery is expected to have build errors from unresolved references — this is noted in its README).
14. Build succeeds for compilable projects: `dotnet build src/AccessFormJson.Contracts/` and `dotnet build src/AccessFormJson.Extractor/`.

**Creates:** `.gitignore`, `access-form-json.sln`, `ai-router/*`, `docs/ai-led-session-workflow.md`, `docs/session-sets/*/spec.md`, `src/AccessFormJson.Contracts/`, `src/AccessFormJson.Extractor/`, `src/AccessFormJson.Discovery/` (with reference files), `renderer/`, `schemas/`
**Touches:** None (new repository)
**Ends with:** `dotnet build` succeeds for Contracts and Extractor projects; Discovery has reference files with a README explaining build status
**Progress keys:** `session-1/git-init`, `session-1/gitignore`, `session-1/ai-router`, `session-1/workflow-docs`, `session-1/session-set-dirs`, `session-1/solution`, `session-1/contracts-project`, `session-1/extractor-project`, `session-1/discovery-project`, `session-1/renderer-placeholder`, `session-1/schema-placeholder`, `session-1/build`

### Session 2 of 2: Orchestrator Instruction Files, README & Initial Commit

**Steps:**
1. Create `CLAUDE.md` with:
   - Project overview: Access Form-to-JSON — extracts Access form definitions into standalone JSON files rendered by a single-file HTML application.
   - Repository structure summary.
   - Session-set workflow reference: pointer to `docs/ai-led-session-workflow.md`.
   - AI router import snippet (Python, using `importlib` pattern from workflow doc).
   - API key export commands (Windows: `set`, Unix: `export`).
   - Build commands: `dotnet build`, and note that Discovery project is reference-only until adapted.
   - Code style rules: PascalCase public, `_camelCase` private, nullable reference types enabled, COM property reads wrapped in individual try/catch.
   - Mandatory rules: never skip verification, one session only, log every step, delegate reasoning.
2. Create `AGENTS.md` with the same content adapted for Codex conventions.
3. Create `GEMINI.md` with the same content adapted for Gemini conventions.
4. Create `README.md` at repository root with:
   - Project name and one-paragraph description.
   - Three-part architecture overview (Schema, Renderer, Extractor).
   - Quick start section (placeholder — will be updated as deliverables are built).
   - Link to `docs/ai-led-session-workflow.md` for contributors.
   - License: MIT.
5. Create Python virtual environment setup script (`scripts/setup-venv.sh` and `scripts/setup-venv.ps1`) that creates `.venv` and installs router dependencies.
6. Initial commit: `git add -A && git commit -m "Initial repository setup"`.

**Creates:** `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `README.md`, `scripts/setup-venv.*`
**Touches:** None
**Ends with:** Clean git status after initial commit; `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` contain accurate project information
**Progress keys:** `session-2/claude-md`, `session-2/agents-md`, `session-2/gemini-md`, `session-2/readme`, `session-2/venv-scripts`, `session-2/initial-commit`

---

## Code Style

- **Namespace:** `AccessFormJson.Contracts` for shared types; `AccessFormJson.Extractor` for the CLI; `AccessFormJson.Discovery` for inspectors
- **Naming:** PascalCase for public members, `_camelCase` for private fields
- **Nullable reference types:** Enabled in all projects
- **JSON serialization:** Use `System.Text.Json` with `JsonPropertyName` attributes and `JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase }`
- **COM interop:** Every COM property read wrapped in individual try/catch (consistent with existing `ComAutomationInspector` pattern)

## Testing

```bash
# Build compilable projects
dotnet build src/AccessFormJson.Contracts/
dotnet build src/AccessFormJson.Extractor/

# Discovery project is reference-only — does not build until adapted
```
