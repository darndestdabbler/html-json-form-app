# Repo Rework — Change Log

> Set: `repo-rework`
> Started: 2026-05-18
> Completed: 2026-05-18
> Sessions: 3 of 3
> Orchestrators: claude-opus-4-7
> Authorization: `docs/planning/rework-proposal.md` (v2)

## Outcome

This session set has transformed the repository from a three-part product vision (JSON schema, HTML renderer, and a .NET-based Access database extractor with an AI-orchestrated UAT workflow) into a focused, single-part product. The current scope is a single-file HTML form renderer that captures structured data conforming to its companion JSON schema. All .NET Access-extractor scope has been deleted, and UAT-checklist orchestration has been removed from the AI-led session workflow configuration and documentation. Author-facing artifacts have been seeded for subsequent session sets to build upon.

## Per-session summary

- **Session 1:** Closed the `renderer-uat-coverage` and `access-extractor` session sets, marking them as superseded. Performed a stale-reference sweep, capturing evidence for consumption by Sessions 2 and 3. Hard-deleted three superseded session-set folders (`renderer-uat`, `renderer-uat-coverage`, `access-extractor`) and created `docs/session-sets/_superseded.md` to manifest these changes. Completed in two commits.
- **Session 2:** Hard-deleted the `src/` tree (comprising Contracts, Extractor, and Discovery projects) and `access-form-json.sln`. Removed UAT task types (`uat-plan-generation`, `uat-coverage-review`) from `ai-router/router-config.yaml`. Deleted sections regarding UAT Checklist Rules, When UAT Is Required, and E2E Coverage Before UAT from `docs/ai-led-session-workflow.md`, collapsing and renumbering workflow rules 9-11. Cleaned seven vestigial `// UAT item:` comments from three Playwright specification files and deleted the obsolete `scripts/verify_session.py`.
- **Session 3:** Rewrote `project-guidance.md`, replacing the "Human UAT Philosophy" section with the new "Manual Review For Visual And Trust-Sensitive Output Changes Principle" and removing the "Human UAT And Checklist Editor Convention"; the "Testing Hierarchy" section was reworded to reflect the new architecture. Five UAT-specific lessons were moved into a new `docs/planning/lessons-learned-archive.md`. `docs/planning/project-status.md` and `README.md` were rewritten to align with the one-part product architecture. UAT references were stripped from `CLAUDE.md`, `AGENTS.md`, and `GEMINI.md`. The schema title and sample `createdBy` values were renamed for consistency. The never-started `documentation` and `accessibility` session sets were closed as superseded (folders retained, change-logs written, and `_superseded.md` updated). New files were seeded: `docs/form-author-guide.md` (covering attachment naming and external-signing pointers), `docs/planning/pdf-archival-upgrade.md` (a WeasyPrint companion CLI stub), and `scripts/update-dompurify.{ps1,sh}` (a pinned-release re-inliner with dry-run defaults and a placeholder SHA for `sanitized-html` set 6).

## What's next

The `rework-proposal.md` queues the following session sets:
- `batch-validation` (set 2)
- `a11y-hardening` (set 3)
- `print-and-archive` (set 4)
- `access-code-gate` (set 5)
- `sanitized-html` (set 6)
- `controls-and-branding-polish` (set 7)
Sets 4, 5, 6, and 7 include manual review checkpoints.

## Verification

Every session concluded with a cross-provider session-verification call. Session 3's verifier returned VERIFIED without issues. Full session reviews are archived under `docs/session-sets/repo-rework/session-reviews/`.

## Cost

Total routed API spend for `repo-rework`: **$2.1015** across 12 routed
calls (3 to Opus for session verification, 9 to Gemini Flash for
narrative prose and close-out change-logs). Opus accounted for 99.8%
of the cost; Gemini Flash for the rest. Per-session breakdown:

- Session 1: $0.685 (1 Opus verification + 2 Gemini Flash close-outs)
- Session 2: $0.431 (1 Opus verification + 1 Gemini Flash router-smoke)
- Session 3: $0.985 (1 Opus verification + 6 Gemini Flash narrative /
  close-out / change-log calls)

Authoritative source: `python -m ai_router.cost_report` against
`docs/session-sets/repo-rework/activity-log.json`.
