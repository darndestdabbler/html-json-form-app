# Brief

> The person's brief for this repository, recorded at the start of
> session 1 (2026-12-02). The change plan in `solution-plan.md` is
> derived from it.

## In the person's words

> This project was built using an old version of
> dabbler-ai-orchestration. We need to convert it to the new framework
> and then get it ready for production ASAP, including hosting the form
> on GitHub.

## What that asks for

- **Convert to the new framework.** Retire the old
  dabbler-ai-orchestration assets (the Python `ai-router/`, the
  session-set workflow document and `docs/session-sets/`, the scripts
  that served those sessions, and the old engine bootstraps in
  `CLAUDE.md`, `AGENTS.md` and `GEMINI.md`), and fit the new
  framework's `dabbler.yaml` to the tests this repository has.
- **Ready for production, as soon as possible.** The test suite runs
  on every push, and the renderer is safe to serve from a public URL.
- **Host the form on GitHub.** The renderer is published with GitHub
  Pages.

## Out of scope

- New renderer features or schema additions.
- The PDF/A companion CLI described in `pdf-archival-upgrade.md`.
- Restructuring, retargeting or reformatting the projects: the
  renderer stays one static `index.html`, the tests stay Playwright.
