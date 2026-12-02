# Project Status — HTML / JSON Form App

> **Purpose:** Capture everything a fresh orchestrator (Claude, Codex,
> Gemini) needs to know about the current state of this repository.
> **Read order:** This file first, then the authoritative files it
> points to.

---

## Project in one paragraph

A focused, one-part product: a static single-file HTML form renderer
that captures structured data, paired with the JSON form schema it
consumes. The renderer (`renderer/index.html`) opens a `.form.json`
file, renders the form, validates input, lets the user save or submit,
and emits the result as `.form.json` — making the same JSON both
input and output, and therefore an archival format. There is no
backend and no build step. Development follows an AI-led session
workflow (spec → sessions → cross-provider verification → commit →
E2E tests → change log → lessons learned) backed by a Python AI
router that delegates reasoning tasks to cheaper external models and
runs cross-provider verification at the end of every session.

---

## Where durable content lives

Everything below is the authoritative source for its topic.

| Topic | Authoritative file |
|---|---|
| Strategic direction driving the current state of the repo | `docs/planning/rework-proposal.md` (v2) |
| Durable strategic commitments (principles, conventions) | `docs/planning/project-guidance.md` |
| Practical lessons from execution | `docs/planning/lessons-learned.md` |
| Lessons retired by the rework (preserved, not deleted) | `docs/planning/lessons-learned-archive.md` |
| Session-set workflow — procedure, rules, router usage, cross-provider verification, Step 7 disagreement, Step 9 reorganization, mandatory rules list | `docs/ai-led-session-workflow.md` |
| Manifest of hard-deleted / closed session sets | `docs/session-sets/_superseded.md` |
| Orchestrator bootstrap (API keys, import snippets) | `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` |
| Router design rationale (rules-first verifier selection, per-task `on_disagreement`, complexity-heuristic stopping point) | Comment blocks inline in `ai-router/router-config.yaml` |
| LLM instructions used for every routed task | `ai-router/prompt-templates/system-prompts.md`, `task-prompts.md`, `verification.md` |
| Form schema contract | `schemas/form-schema.json` (and its `README.md`) |
| Renderer entry point | `renderer/index.html` |
| Sample form data | `renderer/samples/*.form.json` |
| Author-facing guidance (attachment naming, external services) | `docs/form-author-guide.md` |
| Future PDF/A-2b companion CLI design stub | `docs/planning/pdf-archival-upgrade.md` |

If a fact is not in one of these files, treat it as unresolved rather
than reconstructing it from conversation history.

---

## Canonical repo layout

```
<repo-root>/
├── CLAUDE.md
├── AGENTS.md
├── GEMINI.md
├── README.md
├── renderer/
│   ├── index.html
│   ├── README.md
│   └── samples/
│       └── *.form.json
├── schemas/
│   ├── form-schema.json
│   └── README.md
├── tests/                              (Playwright E2E specs)
├── scripts/
│   ├── update-dompurify.ps1
│   └── update-dompurify.sh
├── ai-router/
│   ├── __init__.py
│   ├── config.py
│   ├── metrics.py
│   ├── models.py
│   ├── notifications.py
│   ├── prompting.py
│   ├── providers.py
│   ├── report.py
│   ├── requirements.txt
│   ├── router-config.yaml
│   ├── router-metrics.jsonl            (runtime log, not checked in fresh)
│   ├── session_log.py
│   ├── utils.py
│   ├── verification.py
│   └── prompt-templates/
│       ├── system-prompts.md
│       ├── task-prompts.md
│       └── verification.md
└── docs/
    ├── ai-led-session-workflow.md
    ├── form-author-guide.md
    ├── planning/
    │   ├── project-status.md           (this file)
    │   ├── project-guidance.md
    │   ├── lessons-learned.md
    │   ├── lessons-learned-archive.md
    │   ├── rework-proposal.md
    │   └── pdf-archival-upgrade.md
    └── session-sets/                   (per-session-set specs + logs)
        └── _superseded.md
```

UAT execution lives in the sibling `uat-checklist-editor` repo;
UAT-DSL-to-Playwright generation lives in the sibling
`dabbler-uat-dsl` repo. Neither is a dependency of this repo and
neither references it.

---

## Recommended orchestrator upload subset

When starting a new chat session (Claude Project, Codex, Gemini) for
continuing work, the repo clone is the source of truth for code;
uploaded project knowledge is the source of truth for durable workflow
and governance context. A compact upload set is usually sufficient:

- The three orchestrator instruction files (`CLAUDE.md`, `AGENTS.md`, `GEMINI.md`)
- `docs/ai-led-session-workflow.md`
- `docs/planning/project-status.md` (this file)
- `docs/planning/project-guidance.md`
- `docs/planning/lessons-learned.md`
- `docs/planning/rework-proposal.md`
- `ai-router/router-config.yaml`
- The three prompt-template files
- `schemas/form-schema.json` (when schema-relevant)

Python router modules are uploaded only when a session actually edits
them.

---

## Working voice (carried forward)

The discipline below was developed across sessions on sibling
AI-led repositories and carries over here:

- **Don't over-engineer.** Prefer the simplest answer that honors the
  workflow. Complex consensus schemes, auto-promotion trust timers,
  and interactive step authoring have been considered and correctly
  rejected in the past.
- **Don't propose new custom tools.** Extensions to existing files and
  existing tools are preferred over new surfaces.
- **Push back when warranted.** Real pushback with reasoning is more
  valuable than agreement. Cross-provider review itself sometimes
  surfaces incorrect findings; verifying before implementing is part of
  the discipline.
- **Favor procurement-friendly answers over clever ones.** Review
  boards are the audience; boring answers win.
- **Budget tool calls carefully.** Multi-session work benefits from
  clean partial handoffs over rushed completion in one session.
