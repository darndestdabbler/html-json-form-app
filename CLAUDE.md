# CLAUDE.md

## Project Overview

Integrated repo for a single-file HTML form application that renders
forms and captures structured data, paired with the JSON form schema
it consumes and the AI-led workflow assets used to develop both from
one canonical solution. The primary deliverable is the `index.html`
renderer plus `.form.json` sample files.

Current intended development mode: work from the integrated repo layout
in this directory. Do not add sibling-repo dependencies unless a session
spec explicitly requires it.

## Required reading before every session

- `README.md` — repo layout and build entry points
- `docs/planning/project-guidance.md` — durable principles + conventions
- `docs/planning/lessons-learned.md` — repo-specific failure patterns and
  tactics learned from prior sessions
- `docs/ai-led-session-workflow.md` — the authoritative session-set workflow.
  This is the single source of truth for the step-by-step procedure, the AI
  router usage, cross-provider verification, **the Step 7
  verifier-disagreement resolution procedure (four human options, disagreement
  logging)**, the Step 9 reorganization review (run after the Step 8 notify
  so the human is not blocking the completion signal), **the Delegation
  Discipline rules (when to route vs. handle directly)**, and the mandatory
  rules list. Do not duplicate that content here.

When the human says **"Start the next session"**, follow the workflow in
`docs/ai-led-session-workflow.md` exactly. What follows below is only the
Claude-specific bootstrap the workflow needs.

## Claude-specific bootstrap

### API key export (Windows)

```bash
export GEMINI_API_KEY=$(powershell -Command "[System.Environment]::GetEnvironmentVariable('GEMINI_API_KEY', 'User')" | tr -d '\r')
export ANTHROPIC_API_KEY=$(powershell -Command "[System.Environment]::GetEnvironmentVariable('ANTHROPIC_API_KEY', 'User')" | tr -d '\r')
export OPENAI_API_KEY=$(powershell -Command "[System.Environment]::GetEnvironmentVariable('OPENAI_API_KEY', 'User')" | tr -d '\r')
.venv/Scripts/python.exe -c "
import os
missing = [k for k in ('ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY') if not os.environ.get(k)]
if missing:
    raise SystemExit(f'Missing environment variables: {missing}')
print('API keys OK')
"
```

If keys are missing, stop and tell the human.

### AI router import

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
```

The same module exposes `send_session_complete_notification()`, which reads
`PUSHOVER_API_KEY` and `PUSHOVER_USER_KEY` from the environment or Windows
User environment.

### Delegation Discipline (pointer)

Your role is orchestrator, not solo coder. Reasoning tasks — code review,
security review, architecture, analysis, documentation, test generation,
session verification — **always** go through `route()`. Only handle work
directly when it is mechanical, single-file, and under ~50 lines.

This is not cost paranoia; it is the design of the workflow. The router
already picks the cheapest capable model and applies the correct reasoning
depth from `router-config.yaml`. Your job is to pass the right `task_type`
and let the router handle the rest.

See `docs/ai-led-session-workflow.md` → **Delegation Discipline** for the
full criteria, the human-tunable thresholds (in `ai-router/router-config.yaml`
under `delegation:`), and the rationale.

### Session-state file maintenance

Every session set has a `session-state.json` alongside `spec.md` and
`activity-log.json` (e.g.
`docs/session-sets/<set-name>/session-state.json`). It is read by the
external **Session Set Explorer** tool, so the orchestrator must keep
it accurate. The orchestrator is under active development and the
authoritative procedure may move into `docs/ai-led-session-workflow.md`
later; until then, follow these rules:

- **When starting a session** (after identifying the active set in
  workflow Step 1): set `currentSession` to the session number you are
  about to execute. Stage and commit the change with the rest of the
  session's work.
- **When ending every session** (before workflow Step 8's commit):
  append the completed session number to `completedSessions` (which is
  a JSON array of integers, e.g. `[1, 2]`).
- **When ending the LAST session of the set** (in the same commit as
  the change-log):
  - Set `status` to `"complete"`.
  - Set `lifecycleState` to `"complete"`.
  - Set `completedAt` to the current UTC timestamp in ISO-8601 form
    (e.g. `"2026-05-19T05:30:00Z"`).

Do not change `schemaVersion`, `sessionSetName`, `totalSessions`,
`startedAt`, `verificationVerdict`, or `orchestrator` unless the human
explicitly directs it.

## Building & Testing

No compilation step. The renderer is a single `index.html` file served
statically; samples are JSON. Typical loops:

```bash
# Serve the renderer locally for manual inspection:
npx http-server renderer -p 8080 -c-1

# Run the Playwright E2E suite (headless Chromium):
npx playwright test

# Run a single spec:
npx playwright test tests/e2e/<spec-name>.spec.ts
```

Playwright browsers are cached machine-wide under
`%LOCALAPPDATA%\ms-playwright`; nothing is committed to the repo.

## Repository Structure

- `renderer/` — single-file HTML form renderer (`index.html`) + sample
  `.form.json` files.
- `schemas/form-schema.json` — JSON Schema describing `.form.json` files.
- `tests/` — Playwright E2E specs + any helper fixtures.
- `ai-router/` — Python router, prompt templates, workflow utilities.
- `scripts/` — maintenance scripts (e.g., `update-dompurify.ps1` /
  `.sh` for refreshing the inlined sanitizer).
- `docs/` — workflow docs, planning notes, session sets.
- `docs/form-author-guide.md` — author-facing guidance: file-attachment
  naming conventions and pointers to external services (DocuSign,
  online notary) for needs the renderer deliberately does not handle.

Code style conventions (HTML, CSS, JavaScript, JSON shape) live in
`docs/planning/project-guidance.md` → Conventions → Code Style.

<!-- dabbler:managed:start -->
@AGENTS.md

---

## Engine tail (Claude Code)

You are **Claude Code**. The managed body above arrived through the
`@AGENTS.md` import, which Claude Code expands at load time — `AGENTS.md`
is the one copy, so nothing here can drift from what the other engines
read.

<!-- dabbler:managed:end -->
