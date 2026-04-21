# Project Status — HTML / JSON Form App

> **Purpose:** Capture everything a fresh orchestrator (Claude, Codex,
> Gemini) needs to know about the current state of this repository.
> **Read order:** This file first, then the authoritative files it
> points to.

---

## Project in one paragraph

A prototype that pairs a single-file HTML form renderer with a JSON form
schema, developed under an AI-led session workflow. The renderer
(`renderer/index.html`) consumes `.form.json` files conforming to the
schema (`schemas/form-schema.json`) and renders, validates, and
persists forms with no backend and no build step. The workflow
(spec → sessions → cross-provider verification → commit → E2E tests →
human UAT → change log → lessons learned) is the same workflow applied
across other repositories built from the same approach; what is
repo-specific is the HTML/JSON domain and the Playwright-based E2E
harness that covers the renderer.

---

## Where durable content lives

Everything below is the authoritative source for its topic.

| Topic | Authoritative file |
|---|---|
| Durable strategic commitments (principles, conventions) | `docs/planning/project-guidance.md` |
| Practical lessons from execution | `docs/planning/lessons-learned.md` |
| Session-set workflow — procedure, rules, router usage, verification, UAT, close-out | `docs/ai-led-session-workflow.md` |
| Orchestrator bootstrap (API keys, import snippets) | `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` |
| Router design rationale (rules-first verifier selection, per-task `on_disagreement`, complexity-heuristic stopping point) | Comment blocks inline in `ai-router/router-config.yaml` |
| LLM instructions used for every routed task | `ai-router/prompt-templates/system-prompts.md`, `task-prompts.md`, `verification.md` |
| UAT checklist schema and editor behavior | `uat-checklist-editor` repo (separate): `checklist-schema.json`, `index.html`, `README.md`, `sample-checklist.json` |
| Form schema contract | `schemas/form-schema.json` (and its `README.md`) |
| Renderer entry point | `renderer/index.html` |
| Sample form data | `renderer/samples/*.form.json` |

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
│   └── samples/
│       └── *.form.json
├── schemas/
│   ├── form-schema.json
│   └── README.md
├── tests/                              (Playwright E2E specs)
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
    ├── planning/
    │   ├── project-status.md           (this file)
    │   ├── project-guidance.md
    │   └── lessons-learned.md
    └── session-sets/                   (per-session-set specs + logs)
```

The UAT checklist editor (`checklist-schema.json`, `index.html`,
`README.md`, `sample-checklist.json`) lives in the separate
`darndestdabbler/uat-checklist-editor` repo.

Supporting extractor tooling (for sourcing `.form.json` files from other
systems) may live alongside these folders when a session set introduces
it; it is not part of the core HTML/renderer deliverable.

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
