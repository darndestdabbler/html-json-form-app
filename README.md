# access-form-json

`access-form-json` extracts form definitions from Microsoft Access
databases and emits standalone `.form.json` files that can be rendered,
filled, and submitted using a single-file HTML application. No backend,
no accounts, no vendor lock-in -- the same JSON is the input to the
renderer, the output of a fill-in session, and a durable archival format.

## Three-part architecture

The project is delivered in three pieces, each built in its own
session set under `docs/session-sets/`:

1. **JSON Form Schema** (`schemas/form-schema.json`).
   A JSON Schema describing arbitrary forms: fields, sections, repeating
   sections, validation rules, and submission metadata. This is the
   contract shared by the renderer and the extractor.

2. **HTML Form Renderer** (`renderer/index.html`).
   A single HTML file that loads a `.form.json` file, renders the form
   with appropriate controls, validates input, and lets the user save or
   submit the completed form. No build step, no runtime dependencies.

3. **Access Form Extractor CLI** (`src/AccessFormJson.Extractor/`).
   A .NET console app that reads Access `.accdb` form definitions via
   COM automation, applies layout analysis and convention-based
   inference, and emits `.form.json` files conforming to the schema.

## Quick start

_Session 2 of `solution-setup` bootstraps the repo; deliverables come
online in later session sets. The commands below describe the intended
developer loop once the deliverables exist._

```bash
# .NET (Contracts + Extractor build today; Discovery is reference-only):
dotnet build src/AccessFormJson.Contracts/
dotnet build src/AccessFormJson.Extractor/

# Python AI router (see scripts/setup-venv.* for a helper that does this):
.venv/Scripts/python.exe -m pip install -r ai-router/requirements.txt

# Renderer: open renderer/index.html in a browser with a .form.json file
# (filled in by the form-schema-renderer session set).
```

## Repository layout

- `src/AccessFormJson.Contracts/` -- shared form-schema .NET types.
- `src/AccessFormJson.Extractor/` -- .NET console CLI (entry point).
- `src/AccessFormJson.Discovery/` -- reference inspectors copied from
  the `Dabbler.Discovery` project; reference-only until the
  access-extractor session set adapts them.
- `renderer/` -- single-file HTML form renderer and sample form JSON.
- `schemas/form-schema.json` -- JSON Schema for `.form.json` files.
- `ai-router/` -- Python router that dispatches reasoning tasks to
  cheaper external models and runs cross-provider verification.
- `docs/ai-led-session-workflow.md` -- the full AI-led session-set
  workflow followed by every contributor, human or AI.
- `docs/session-sets/` -- per-feature plans (`spec.md`, activity logs,
  session reviews).
- `scripts/` -- venv setup helpers for the Python router
  (`setup-venv.sh`, `setup-venv.ps1`).

## Contributing

See `docs/ai-led-session-workflow.md` for how work is planned and
executed one session at a time, and `CLAUDE.md` / `AGENTS.md` /
`GEMINI.md` for the orchestrator-specific instructions.

## License

MIT.
