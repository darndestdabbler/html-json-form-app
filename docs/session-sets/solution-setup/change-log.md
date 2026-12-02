# Change Log: solution-setup

This document summarizes the deliverables for the `solution-setup`
session set. The purpose of this set was to create the git repository,
solution structure, and AI-led workflow infrastructure for the
`access-form-json` project. The set completed on 2026-04-17.

## Deliverables

- Git repository initialized at the project root.
- `.gitignore` covering .NET, Python, Node.js, editor artifacts, and
  ai-router state files.
- `ai-router/` Python module copied from the parent platform repo.
- `docs/ai-led-session-workflow.md` workflow reference copied verbatim.
- `docs/session-sets/` scaffolding with `spec.md` files for all planned
  sets (`solution-setup`, `form-schema-renderer`, `access-extractor`,
  `accessibility`, `documentation`) and `session-reviews/` +
  `issue-logs/` subfolders for the active set.
- `access-form-json.sln` solution file registering all three projects.
- `src/AccessFormJson.Contracts/` class library with a placeholder
  `FormDefinition.cs` marker.
- `src/AccessFormJson.Extractor/` console application wired with a
  project reference to `AccessFormJson.Contracts`.
- `src/AccessFormJson.Discovery/` class library seeded with reference
  sources from the precursor `Dabbler.Discovery` project and a README
  documenting the "reference-only until adapted" status.
- `renderer/index.html` and `renderer/README.md` placeholders that point
  forward to the `form-schema-renderer` session set.
- `schemas/form-schema.json` minimal JSON Schema 2020-12 placeholder.
- `CLAUDE.md` orchestrator instruction file (project-specific).
- `AGENTS.md` orchestrator instruction file for Codex.
- `GEMINI.md` orchestrator instruction file for Gemini.
- `README.md` at the repo root with project overview, three-part
  architecture, quick start, contributor pointer, and MIT license.
- `scripts/setup-venv.sh` and `scripts/setup-venv.ps1` that create
  `.venv` and install `ai-router/requirements.txt` using `python -m pip`.

## Verification

- **Session 1:** cross-provider verification was intentionally skipped
  with explicit human approval. The `ai-router` infrastructure that
  verification depends on was only coming into existence during this
  session, so no external reviewer could run. This skip is captured in
  `activity-log.json` as `session-1/verification-skipped`.
- **Session 2:** full cross-provider verification was executed via
  `route(task_type="session-verification")`. The Opus verifier returned
  `PASS` with 0 Critical, 0 Major, and 4 Minor issues. Minor #3 (README
  using `.venv/Scripts/pip` instead of `python -m pip`) was fixed
  inline. Minors #1, #2, and #4 were deferred with rationale in
  `issue-logs/session-002.json`.

## Deferred / Known Limitations

- `src/AccessFormJson.Discovery/` does not compile in its current form.
  It carries source files copied from the precursor `Dabbler.Discovery`
  project and is intentionally reference-only until the
  `access-extractor` session set adapts namespaces, dependencies, and
  form-specific properties.
- `docs/planning/` guidance files are not yet written. The orchestrator
  instruction files and the workflow doc reference
  `docs/planning/guiding-principles.md` and
  `docs/planning/lessons-learned.md` as mandatory pre-session reading,
  but these files are out of scope for this session set and will be
  introduced by a later session (most naturally at the start of the
  next session set).
- Minor packaging deferrals from Session 2 (execute-bit on
  `setup-venv.sh`, Unix fallback in `setup-venv.ps1`, `--` vs `—` style
  choice) carry forward verbatim; none blocks downstream work.

## Next Session Sets

- `form-schema-renderer` -- define the JSON Form Schema and build the
  single-file HTML renderer.
- `access-extractor` -- adapt the Discovery reference code and build the
  .NET extractor CLI.
- `documentation` -- produce user-facing and contributor documentation.
- `accessibility` -- ensure the renderer meets accessibility targets.
