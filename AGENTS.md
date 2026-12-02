# AGENTS.md (Codex)

## Project Overview

Integrated repo for a single-file HTML form application that renders
forms and captures structured data, paired with the JSON form schema
it consumes and the AI-led workflow assets used to keep renderer,
schema, and test work in one canonical place.

Current intended development mode: work from the integrated repo layout
in this directory. Do not add sibling-repo dependencies unless a session
spec explicitly requires it.

## Required reading before every session

- `README.md` -- repo layout and build entry points
- `docs/planning/project-guidance.md` -- durable principles + conventions
- `docs/planning/lessons-learned.md` -- repo-specific failure patterns and
  tactics learned from prior sessions
- `docs/ai-led-session-workflow.md` -- the authoritative session-set
  workflow. This is the single source of truth for the step-by-step
  procedure, the AI router usage, cross-provider verification, **the
  Step 7 verifier-disagreement resolution procedure (four human
  options, disagreement logging)**, the Step 9 reorganization review (run
  after the Step 8 notify so the human is not blocking the completion
  signal), **the Delegation Discipline rules (when to route vs. handle
  directly)**, and the mandatory rules list. Do not duplicate that content
  here.

When the human says **"Start the next session"**, follow the workflow in
`docs/ai-led-session-workflow.md` exactly. What follows below is only the
Codex-specific bootstrap the workflow needs.

## Codex-specific bootstrap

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

Use `.venv/Scripts/python.exe` to run Python scripts on Windows. The same
module exposes `send_session_complete_notification()`, which reads
`PUSHOVER_API_KEY` and `PUSHOVER_USER_KEY` from the environment or Windows
User environment.

### Delegation Discipline (pointer)

Your role is orchestrator, not solo coder. Reasoning tasks -- code review,
security review, architecture, analysis, documentation, test generation,
session verification -- **always** go through `route()`. Only handle work
directly when it is mechanical, single-file, and under ~50 lines.

This is not cost paranoia; it is the design of the workflow. The router
already picks the cheapest capable model and applies the correct reasoning
depth from `router-config.yaml`. Your job is to pass the right `task_type`
and let the router handle the rest.

See `docs/ai-led-session-workflow.md` -> **Delegation Discipline** for the
full criteria, the human-tunable thresholds (in `ai-router/router-config.yaml`
under `delegation:`), and the rationale.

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

- `renderer/` -- single-file HTML form renderer (`index.html`) + sample
  `.form.json` files.
- `schemas/form-schema.json` -- JSON Schema describing `.form.json` files.
- `tests/` -- Playwright E2E specs + any helper fixtures.
- `ai-router/` -- Python router, prompt templates, workflow utilities.
- `scripts/` -- maintenance scripts (e.g., `update-dompurify.ps1` /
  `.sh` for refreshing the inlined sanitizer).
- `docs/` -- workflow docs, planning notes, session sets.
- `docs/form-author-guide.md` -- author-facing guidance: file-attachment
  naming conventions and pointers to external services (DocuSign,
  online notary) for needs the renderer deliberately does not handle.

Code style conventions (HTML, CSS, JavaScript, JSON shape) live in
`docs/planning/project-guidance.md` -> Conventions -> Code Style.

<!-- dabbler:managed:start -->
# AI orchestrator instructions — `html-json-form-app`

> `AGENTS.md` is the single source of this managed body; `CLAUDE.md`
> imports it and adds only its engine tail. Do not hand-edit inside the
> fence; re-run `dabbler bootstrap` to refresh it.

## Your role

You are the **orchestrator** for `html-json-form-app`: you do the mechanics — file
edits, shell, git — and the framework owns the lifecycle, one move at a time.
**Opened to consult, you are not the orchestrator**: read `dabbler consult --sessions-dir docs/sessions` first, ask
for no instruction, and commit what you change -- but with `--mechanic`, commit nothing: the framework lands your fix.

## How to run a session

Sessions are numbered under one sessions root (`docs/sessions/`), so no
command takes a handle to one.

**Start Session registers the session and opens your CLI.** You ask the
framework for an instruction once:

    dabbler session next --sessions-dir docs/sessions

It prints one instruction, as JSON, and exits. Do what its `ask` says, then
start its `answer_command` — running it is the answer — **as a background
command**, so this chat stays free for the operator. It stays open while the
framework checks, tests, reviews, commits and pushes, which can take many
minutes, and what it prints when it exits is your next instruction: act on
that one the same way, until one says `done`. Never poll it, and never start
anything else to wait with.

The operator can talk to you while it runs: answer them, and leave it
running. `dabbler status` says which instruction is owed, and for how long.

Outside VS Code the operator types the start: `dabbler session start
--sessions-dir docs/sessions --engine <engine> --provider <provider>` (a
seat adds `--model`). `dabbler session run --mailbox` is the older loop, a
fallback a person starts by hand; what it refuses says what to run under it.

## What comes back

Four kinds of instruction, and no fifth:

- **`step`** — work to do. Its `ask` says what; do it, then report with
  the `answer_command`. `--files` may be left out, and the framework takes
  the step's files from what changed; named, it lists every file you
  changed and nothing else.
- **`rejection`** — the answer was refused, and `reasons` says why. Fix
  it and answer again; three refusals of one step stop the session. A
  round's findings arrive as one too, and that one is ANSWERED rather
  than fixed: its `ask` says to change no file and to dispose of each.
- **`interrupt`** — the same instruction re-issued because something
  reached the framework while you worked; `reasons` carries it first,
  and the answer owed is the one you already owed.
- **`done`** — the session is over and closed. Stop.

**When an answer command exits, read what it printed.** A JSON instruction:
act on it. A line saying `refused`, or a stop (`Next:` and its ways on): do
what it says, and never repeat a stop. Anything else — it ended on progress
lines, or printed nothing — and it was cut off: start that exact command
again at once. An answer is taken once, the repeat carries on from where the
framework is, and the framework does not finish a session by itself.

Everything the framework does for itself happens between instructions:
declaring the work, each step's own checks, cross-provider verification and
its remediation rounds, the suites as the run of record, the commit, the
push, and the close. What runs is each step's own checks and the tests named
after what it changed, then the suites — whole, or the ones the session
selects where a whole run costs too much, and whole before a release; the
Primary Reviewer reviews without writing or running one. None of them is
yours to run or to skip ahead to — the instruction in hand is the whole of
what is asked, and `dabbler version` says which router this is. A source
file's tests are the file named after it (`checks.ts`, `checks.test.ts`): a
new public method gets a test there, a changed one has its tests updated.

**The framework owns the clock, the state and the sequencing.** An
instruction that names a command is answered by running that command —
never by watching `run.json` or any other record for what the framework
will do next. The answer command you started is the one thing you wait on.

**A release is a session of its own**, headed `(release: <version>)`: the
framework packs and publishes what is on the trunk; no other session
publishes. Propose each release's version (patch, minor or major) when you
write or amend the plan, for the person to approve with it. Never add a
`packaging:` block to `dabbler.yaml` until the next session is the packaging
session, which does nothing else; the close refuses an unpublished release.

## When the framework stops

- Read the framework's own account before the scrollback: `dabbler status`,
  the `stop` on `.dabbler/runs/s<N>/driver/run.json` with its kind and class,
  the outstanding instruction's `reasons`, and the transcripts.
- Where the framework is source in this tree you may fix it, and the fix
  rides in this session's own diff; where it is an installed package,
  report the step `blocked` with the diagnosis in its notes.
- Never touch the record, a verdict or a gate to get past a stop. The
  protocol is *When the framework stops* in `docs/driving-a-session.md`.

## Hard rules

- State files (`docs/sessions/sessions.json`) and everything under
  `.dabbler/runs/` are written by the router only — never by hand.
  The router commits the state files it writes at the land and the close,
  and a report never names those; it names `session-plan.md` if it edits it.
- Verdicts come from the **Primary Reviewer** -- *not the author* -- and a
  disputed impasse from the **Auxiliary Reviewer** -- *not the author and
  not the primary*. A verdict the framework did not hand you does not exist.
- API keys live in env vars (`DABBLER_ANTHROPIC_API_KEY`,
  `DABBLER_OPENAI_API_KEY`, `DABBLER_GEMINI_API_KEY`), never in files; the
  same rule covers a feed PAT, which configuration names and never holds.
- The router is one command, `dabbler <verb>`: it ships inside the VSIX and
  a VS Code terminal has it on `PATH`; anywhere else run `node "<extension
  dir>/dist/dabbler.cjs" <verb>`. "command not found" is PATH, not keys.
- `cancel`, `rollback` and `close` are a person's, never yours: report the step blocked and say why, and the person cancels or rolls back from the Work Explorer.
- A fix no session covers is a session's own work: insert a session into
  the session plan and make the fix there, never outside a session.
- **Keep what a project is**: its target framework or JDK, its project
  format, its build tool and its test framework, exactly as found -- above
  all under `posture: maintenance`. A new file in a non-SDK `.csproj` is
  listed in it as a `Compile` or `Content` item. A target change is a plan
  the person approves, never a step's own decision.

## Writing files

**Write files with your editing tools, never with a shell heredoc**, and a
binary document -- `.docx`, `.pptx`, `.xlsx`, `.pdf` -- with document tooling.
On a Windows host the shell is usually Git Bash, and a heredoc there eats
backslashes: `\n` arrives as a newline and `\\` as one backslash, so JSON
escapes, regular expressions and Windows paths are silently corrupted on the
way to disk. Nothing fails — the file is written, and it is wrong. The same
goes for `echo` and for `printf` with a format you did not escape twice.

**Nothing may touch the working tree between a report and the
instruction that follows it.** The framework hashes the tree before and
after a step's checks, and an edit made while one is running refuses the
report — correctly, because a check run against a tree that moved under
it proves nothing about either version. Report, then wait for the instruction.

---

## Engine tail (GitHub Copilot)

You read this `AGENTS.md` directly. `CLAUDE.md` imports it rather than
repeating it, so this file is the one place the body exists. GitHub
Copilot loads both files at once and de-duplicates nothing, which is
exactly why only this one carries the body.

Copilot seats: declare `--model` on the first call, the one that
registers, and set the vehicle with `dabbler configure --transport
copilot-cli` when routing through the seat. If `DABBLER_TRANSPORT` is still
set in your environment, unset it: nothing reads it. Review stays
cross-provider on every transport.

<!-- dabbler:managed:end -->
