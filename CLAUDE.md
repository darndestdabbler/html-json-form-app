# CLAUDE.md -- Access Form-to-JSON

## Project Overview

`access-form-json` extracts form definitions from Microsoft Access
databases and emits standalone `.form.json` files that can be rendered,
filled, and submitted using a single-file HTML application. No backend, no
accounts, no vendor lock-in.

The repo contains three deliverables, each built in its own session set:

1. **JSON Form Schema** (`schemas/form-schema.json`) -- a well-defined JSON
   schema describing arbitrary forms with fields, sections, repeating
   sections, validation rules, and submission metadata.
2. **HTML Form Renderer** (`renderer/index.html`) -- a single-file HTML
   application that loads a `.form.json` file, renders the form, validates
   input, and allows the user to save or submit the completed form.
3. **Access Form Extractor CLI** (`src/AccessFormJson.Extractor/`) -- a .NET
   CLI that reads Access `.accdb` form definitions via COM automation,
   applies layout analysis and convention-based inference, and emits
   `.form.json` files conforming to the schema.

Read `README.md` for the current repo layout and quick-start links.
Read `docs/ai-led-session-workflow.md` for the complete session-set
workflow. Read `docs/planning/guiding-principles.md` and
`docs/planning/lessons-learned.md` before every session once those files
are introduced (they are planned but not required by the initial
solution-setup spec).

## AI Router

This project includes an AI Router module (`ai-router/`) for routing
reasoning tasks to cheaper models and verifying results cross-provider.

### When to use the router

- Code review: `route(code, task_type="code-review")` -- auto-verified
- Security review: `route(code, task_type="security-review")` -- auto-verified
- Documentation: `route(code, task_type="documentation")`
- Analysis: `route(question, task_type="analysis")`
- Test generation: `route(code, task_type="test-generation")`
- Session verification: `route(text, task_type="session-verification")`

Do NOT route file creation, shell commands, or anything needing the
filesystem.

### How to use it

The module folder is `ai-router/` (hyphen). Import via `importlib` since
Python cannot import hyphenated names:

```python
import importlib.util, sys

def load_ai_router():
    spec = importlib.util.spec_from_file_location(
        'ai_router', 'ai-router/__init__.py',
        submodule_search_locations=['ai-router'])
    mod = importlib.util.module_from_spec(spec)
    sys.modules['ai_router'] = mod
    spec.loader.exec_module(mod)
    return mod

ar = load_ai_router()
route = ar.route

result = route(
    content="<the text to analyze>",
    task_type="code-review",
    context="<optional background>"
)
print(result.content)
print(result.total_cost_usd)
```

Use `.venv/Scripts/python.exe` to run Python scripts on Windows.
The same module also exposes reusable notification helpers, including
`send_session_complete_notification()`, which reads `PUSHOVER_API_KEY` and
`PUSHOVER_USER_KEY` from the environment or Windows User environment.

## Session Set Workflow

When the human says **"Start the next session"**, follow the procedure in
`docs/ai-led-session-workflow.md` exactly. Summary:

### Step 0: Verify API Keys

Windows (git-bash) loads keys from the User environment:

```bash
export GEMINI_API_KEY=$(powershell -Command "[System.Environment]::GetEnvironmentVariable('GEMINI_API_KEY', 'User')" | tr -d '\r')
export ANTHROPIC_API_KEY=$(powershell -Command "[System.Environment]::GetEnvironmentVariable('ANTHROPIC_API_KEY', 'User')" | tr -d '\r')
.venv/Scripts/python.exe -c "
import os
missing = [k for k in ('ANTHROPIC_API_KEY', 'GEMINI_API_KEY') if not os.environ.get(k)]
if missing:
    raise SystemExit(f'Missing environment variables: {missing}')
print('API keys OK')
"
```

Unix/macOS uses `export KEY=value` directly.

### Step 1: Identify the Active Session Set

```python
from ai_router.session_log import find_active_session_set, SessionLog

SESSION_SET = find_active_session_set("docs/session-sets")
log = SessionLog(SESSION_SET)
next_session = log.get_next_session_number()
```

Detection rules:

1. Folder with `spec.md` + `activity-log.json` but no `change-log.md` --
   **in-progress**.
2. Folder with `spec.md` only -- **not-started** (use if no in-progress
   exists).
3. Folder with `change-log.md` -- **complete** (skip).

### Steps 2-4: Read Spec, Check Prerequisites, Execute Steps

See `docs/ai-led-session-workflow.md` Steps 2-4.

- File creation/modification: do directly, then `log.log_step()`.
- Reasoning tasks: `route()` first, then `log.log_step()` with cost data.

### Step 5: Build and Test

The Discovery project is reference-only until the access-extractor session
set adapts it. Build only the compilable projects:

```bash
dotnet build src/AccessFormJson.Contracts/
dotnet build src/AccessFormJson.Extractor/
```

There are no tests yet; `dotnet test` becomes meaningful once a test
project is introduced.

### Step 6: End-of-Session Verification (MANDATORY)

You MUST NOT verify your own work. Call
`route(task_type="session-verification")` to dispatch the work to a
different AI provider for independent review, then save the raw output
with `log.save_session_review()`. Never edit session review files.

### Step 7: Cost Report, Commit, Notify, Stop

```python
from ai_router import print_cost_report
print_cost_report(SESSION_SET)
```

```bash
git add -A
git commit -m "Session N of M: <description>"
git push
```

```python
from ai_router import send_session_complete_notification

try:
    send_session_complete_notification(
        session_set=SESSION_SET,
        session_number=next_session,
        total_sessions=log.total_sessions,
        verification_verdict="VERIFIED",
        summary="<short description>"
    )
except Exception as exc:
    print(f"Session completed, but Pushover notification failed: {exc}")
```

If Pushover keys are configured, send the notification after a successful
push. If the notification fails, report it, but do not treat the session
itself as failed.

Do NOT start the next session. Wait for the human.

## Rules

- **One session only.** Never execute more than your assigned session.
- **Never skip verification.** Every session must be independently verified.
- **Never edit session review files.** They are the verifier's raw output.
- **Log every step** via `log.log_step()` -- including build and
  verification.
- **Delegate reasoning** to `route()` -- do not perform reviews or analysis
  yourself when the task should go through the router.
- **Treat pending human UAT as blocking.** If a session produces a
  checklist for human execution, hand it off clearly and do not start
  downstream sessions unless the human explicitly overrides that pause.
- **Escalate durable new guidance.** If the human gives an instruction
  that looks like a future guiding principle, ask whether it should be
  added to `docs/planning/guiding-principles.md`.
- **Recommend lessons learned after failures.** When a failure suggests a
  reusable tactic, propose an update to `docs/planning/lessons-learned.md`.

## Code Style

- **Namespaces:** `AccessFormJson.Contracts` for shared types,
  `AccessFormJson.Extractor` for the CLI, `AccessFormJson.Discovery` for
  inspectors.
- **Naming:** PascalCase for public members, `_camelCase` for private
  fields.
- **Nullable reference types:** Enabled in all projects.
- **JSON serialization:** `System.Text.Json` with `JsonPropertyName`
  attributes and
  `JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase }`.
- **COM interop:** Every COM property read wrapped in an individual
  try/catch, consistent with the existing `ComAutomationInspector`
  pattern.

## Building & Testing

```bash
# Compilable projects (Contracts + Extractor):
dotnet build src/AccessFormJson.Contracts/
dotnet build src/AccessFormJson.Extractor/

# Discovery is reference-only until adapted by the access-extractor
# session set -- expect build errors there until then.
```

## Solution Structure

- `src/AccessFormJson.Contracts/` -- shared form-schema types (.NET class
  library).
- `src/AccessFormJson.Extractor/` -- .NET console CLI.
- `src/AccessFormJson.Discovery/` -- reference inspectors copied from the
  `Dabbler.Discovery` project; reference-only until adapted.
- `renderer/` -- single-file HTML form renderer and sample form JSON.
- `schemas/form-schema.json` -- JSON Schema for `.form.json` files.
- `ai-router/` -- routing code, prompt templates, and workflow utilities.
- `docs/` -- workflow doc and session-set artifacts.
- `scripts/` -- venv setup helpers for the Python router.
