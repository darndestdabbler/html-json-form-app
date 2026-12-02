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
- `scripts/` — maintenance scripts (e.g., `update-dompurify.ps1` /
  `.sh` for refreshing the inlined sanitizer).
- `docs/` — planning notes, the session plan and records
  (`docs/sessions/`), session transcripts.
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
