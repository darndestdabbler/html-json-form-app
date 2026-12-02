# Project work plan — sessions

**Written by `dabbler` as a fold of `activity-log.json`.**
Hand edits are overwritten by the next append. The record is the log;
this page is one view of it.

---

## Sessions

The numbered sessions are declared from `session-plan.md`; each one's task is what its own plan step declared.

| # | Session | Releasable | Declared |
| ---: | --- | --- | --- |
| 1 | Author or import the change plan | no | 2026-12-02 |
| 2 | Break the change plan into numbered sessions | — | not declared |

### Session 1 — Author or import the change plan

**Releasable: no.**

Record the person's brief and write the change plan for this repository. The brief: the repository was built under an old version of dabbler-ai-orchestration (the Python ai-router, docs/ai-led-session-workflow.md, docs/session-sets/, per-session scripts and old engine bootstraps in CLAUDE.md, AGENTS.md and GEMINI.md); it is to be converted to the new dabbler framework and made ready for production as soon as possible, including hosting the form renderer on GitHub. This session writes docs/planning/brief.md with the person's words and docs/planning/solution-plan.md: one paragraph on the repository as found (a static single-file renderer in renderer/, its JSON Schema in schemas/, a Playwright + axe-core suite in tests/ run by npm test, no build step) and one section per change -- fit dabbler.yaml's suite to the Playwright specs, retire the old orchestration framework, run the suite in GitHub Actions CI, deploy renderer/ to GitHub Pages, and restrict the ?sample= loader to same-origin sample paths now that the renderer is public -- each saying what changes, where, and how it is shown to work, and naming the session that declares the Playwright suite. It changes no code, test, build file, dabbler.yaml suite or packaging.
