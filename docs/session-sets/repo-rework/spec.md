# Repo Rework Spec

> **Purpose:** Execute the strategic redirect from a three-part
> deliverable (schema + renderer + .NET Access extractor) with
> UAT-checklist orchestration on top, to a focused single-product
> deliverable (form renderer that captures structured data) with the
> AI-led workflow retained but stripped of UAT concerns.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/repo-rework/`
> **Prerequisite:** `docs/planning/rework-proposal.md` (v2,
> post-reviewer-feedback) is in place and approved.
> **Workflow:** Orchestrator → AI Router → Cross-provider
> verification, per `docs/ai-led-session-workflow.md`.
> **Authority for deviations:** The proposal authorizes hard
> deletion of three session-set folders and the `src/` .NET tree,
> overriding the workflow's "never delete only move" guidance for
> these specific items. Each session that performs a deletion must
> disclose this in its verification prompt.

---

## Project Overview

The repo has accumulated artifacts that no longer match the
product direction:

- A three-project .NET scaffolding (`src/AccessFormJson.*` +
  `access-form-json.sln`) for an Access-to-JSON extractor that is
  no longer in scope — external systems with AI capability can
  emit `.form.json` directly.
- Two UAT-on-self session sets (`renderer-uat`,
  `renderer-uat-coverage`) and one extractor session set
  (`access-extractor`) that are superseded by the new direction.
  UAT execution lives in the `uat-checklist-editor` sibling repo;
  UAT-DSL-to-Playwright generation lives in `dabbler-uat-dsl`.
- UAT-specific task types in `ai-router/router-config.yaml`
  (`uat-plan-generation`, `uat-coverage-review`) and an entire
  "When UAT Is Required" / "E2E Coverage Before UAT" section in
  the workflow doc.
- Documentation in the README, project guidance, and lessons
  learned that still describes the old direction.

This set removes all of the above and seeds two new
author-facing artifacts (`docs/form-author-guide.md`,
`docs/planning/pdf-archival-upgrade.md`) plus the
`scripts/update-dompurify.*` maintenance scripts referenced by
later session sets. No renderer or schema *behavior* changes —
those land in sets 2-7.

The full rationale, reviewer feedback, and per-section design
notes are in `docs/planning/rework-proposal.md`. This spec
references that proposal rather than duplicating it; the proposal
is the single source of truth for every design decision.

---

## Feature 1: Close, sweep, delete

### Scope

- Close the in-progress `renderer-uat-coverage` session set and
  the never-started `access-extractor` session set in their own
  commit, so the workflow's `find_active_session_set()` no longer
  auto-resumes superseded work.
- Run a repo-wide grep for stale references (Access extractor,
  UAT, .NET-specific commands) and capture the evidence in the
  session-verification prompt so the verifier can confirm
  coverage.
- Hard-delete the three superseded session-set folders
  (`renderer-uat`, `renderer-uat-coverage`, `access-extractor`)
  and create a `docs/session-sets/_superseded.md` manifest
  recording the commit hash and one-line reason per removed set.

### Standards

- Each close-out change-log is generated via the AI router using
  `task_type='summarization'` with `max_tier=1` (Gemini Flash),
  per the lessons-learned entry on the `gemini-pro` +
  `task_type=summarization` 400 error.
- The Playwright suite (`npx playwright test`) must stay green
  across the session.
- No renderer or schema files are touched in this session — the
  surface is docs and session-set folders only.

---

## Feature 2: Remove .NET and router plumbing

### Scope

- Hard-delete the `src/` tree (Contracts, Extractor, Discovery)
  and `access-form-json.sln`.
- Remove all UAT-specific entries from
  `ai-router/router-config.yaml` (`uat-plan-generation`,
  `uat-coverage-review` in `task_type_overrides`,
  `always_route_task_types`, `task_type_params`,
  `task_type_scores`, and `auto_verify_task_types`).
- Remove the "UAT Checklist Rule", "When UAT Is Required", and
  "E2E Coverage Before UAT" sections from
  `docs/ai-led-session-workflow.md`, and collapse rules 9-11 out
  of the authoritative rules list (renumbering survivors).
- All references to `dotnet build` / `dotnet test` / `.sln` /
  `.csproj` in workflow doc, project-guidance, and orchestrator
  instruction files are removed.

### Standards

- The Playwright suite must stay green.
- `dotnet build` no longer runs anywhere in the repo (because
  the projects and solution are gone) — this is the
  no-.NET-references pass condition.

---

## Feature 3: Documentation and author-facing artifacts

### Scope

- Rewrite `README.md` around the one-part architecture (form
  renderer that captures structured data). Drop the "three-part"
  framing entirely.
- Strip UAT references from `CLAUDE.md`, `AGENTS.md`,
  `GEMINI.md`.
- Edit `docs/planning/project-guidance.md`: remove "Human UAT
  Philosophy" and "Human UAT And Checklist Editor" sections.
  **Add** the new "Manual Review For Visual And Trust-Sensitive
  Output Changes" Principle (text in proposal §3e).
- Move UAT-specific lessons from
  `docs/planning/lessons-learned.md` into a new
  `docs/planning/lessons-learned-archive.md` file. Lessons that
  generalize (per proposal §3f list) stay in the active file
  with their UAT example reworded.
- Rewrite `docs/planning/project-status.md` to match the v2
  proposal (per §3.1 sweep recommendation).
- Seed `docs/form-author-guide.md` with:
  - Attachment naming convention (e.g.,
    `<form-slug>-<fieldId>-<userInitials>.<ext>` placed
    alongside the saved `.form.json` by the user, following
    instructions provided by the form author).
  - Pointers to external e-signature services (DocuSign, online
    notary) for needs the renderer deliberately does not handle.
  - A note that the guide will grow as more author-facing
    decisions accumulate across future session sets.
- Seed `docs/planning/pdf-archival-upgrade.md` as a one-page
  design stub for the future PDF/A-2b companion CLI (referenced
  by set 4).
- Create `scripts/update-dompurify.ps1` and
  `scripts/update-dompurify.sh` as referenced by set 6. Both
  scripts download a pinned DOMPurify release, verify SHA-256,
  and re-inline between `<!-- BEGIN DOMPurify -->` / `<!-- END
  DOMPurify -->` sentinels in `renderer/index.html`. The
  sentinels themselves are not added to `index.html` in this
  session — they land with the actual DOMPurify inline in set
  6. The scripts in this session ship without an inlining target
  yet; their first real use is set 6.

### Standards

- README narrative is generated via the router using
  `task_type='summarization'` (Gemini Flash) with the v2
  proposal as input — narrative prose, not code documentation.
- New principle text for project-guidance.md is generated via
  the router using `task_type='documentation'` (or
  `summarization` if the doc-template wrapping causes issues per
  the existing lesson).
- All scripts pinned to a specific DOMPurify version (latest
  stable at time of authoring) with the SHA-256 recorded in the
  script.

---

## Session Plan

### Session 1 of 3: Close + Delete Superseded Session Sets

**Steps:**

1. **Prelude — close superseded session sets** (proposal §3.0).
   For `renderer-uat-coverage` (in-progress) and
   `access-extractor` (never started but has `session-state.json`):
   - Update `session-state.json` → `lifecycleState: superseded`,
     `status: complete`, `completedAt: <ISO 8601 now>`,
     `verificationVerdict: superseded-by-rework`.
   - Route a one-paragraph close-out change-log via
     `task_type='summarization'` (max_tier=1) and write it to
     `change-log.md` in each folder.
   - Confirm `renderer-uat` is already complete (has
     `change-log.md`); no prelude needed.
2. **Commit the prelude as its own commit.** Message: "Close
   superseded session sets ahead of repo-rework". Two reasons,
   two commits; the deletion commit follows.
3. **Stale-reference sweep** (proposal §3.1). `grep` for the
   named terms (`access-form-json`, `AccessFormJson`, `Access
   form`, `Access Form Extractor`, `extractor`, `uat-`, `UAT`,
   `checklist`, `human-uat`, `dotnet build`, `dotnet test`,
   `.sln`, `.csproj`, `renderer-uat`, `renderer-uat-coverage`,
   `access-extractor`). Save the sweep output as a "sweep
   evidence" section to include in the verification prompt. Do
   **not** edit found references in this session — sessions 2
   and 3 own the edits. The sweep is the inventory.
4. **Hard-delete the three session-set folders.** `git rm -r
   docs/session-sets/renderer-uat
   docs/session-sets/renderer-uat-coverage
   docs/session-sets/access-extractor`.
5. **Create the supersede manifest** at
   `docs/session-sets/_superseded.md` with one entry per
   deleted set, each carrying the commit hash from step 2 (the
   prelude commit, since that's the last commit with the
   folders' close-out state intact) and a one-line reason.
6. **Playwright run.** `npx playwright test` to confirm no
   accidental damage to test infrastructure. Expected: still
   green; this session only touches docs.
7. **Cross-provider session verification** via
   `route(task_type='session-verification')`. Include the
   stale-reference sweep evidence in the prompt. Disclose the
   hard-deletion authorization explicitly.
8. **Commit the deletion + manifest** as a second commit.
   Message: "Session 1 of 3 (repo-rework): delete superseded
   session sets + create supersede manifest".
9. **Push** and send the Pushover notification.

**Creates:** `docs/session-sets/repo-rework/spec.md` (this
file), `docs/session-sets/repo-rework/activity-log.json`,
`docs/session-sets/repo-rework/session-reviews/session-001.md`,
`docs/session-sets/renderer-uat-coverage/change-log.md`,
`docs/session-sets/access-extractor/change-log.md`,
`docs/session-sets/_superseded.md`.
**Touches:** `docs/session-sets/renderer-uat-coverage/session-state.json`,
`docs/session-sets/access-extractor/session-state.json`.
**Deletes:** `docs/session-sets/renderer-uat/`,
`docs/session-sets/renderer-uat-coverage/`,
`docs/session-sets/access-extractor/` (entire folders).
**Ends with:** Two new commits pushed. Stale-reference sweep
evidence captured for sessions 2 and 3. Workflow no longer
auto-resumes superseded work.
**Progress keys:** `session-1/prelude`,
`session-1/prelude-commit`, `session-1/sweep`,
`session-1/delete-folders`, `session-1/manifest`,
`session-1/playwright`, `session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 3: Remove .NET Tree + Router and Workflow UAT Plumbing

**Steps:**

1. **Hard-delete the .NET tree.** `git rm -r src/
   access-form-json.sln`. Confirm via `git status` that no
   stray .NET files remain (`.csproj`, `obj/`, `bin/`).
2. **Edit `ai-router/router-config.yaml`** — remove the entries
   listed in proposal §3c:
   - `routing.task_type_overrides.uat-plan-generation`
   - `routing.task_type_overrides.uat-coverage-review`
   - `delegation.always_route_task_types: uat-plan-generation`
   - `delegation.always_route_task_types: uat-coverage-review`
   - `task_type_params.uat-plan-generation` block
   - `task_type_params.uat-coverage-review` block
   - `complexity.task_type_scores.uat-plan-generation`
   - `complexity.task_type_scores.uat-coverage-review`
   - `verification.auto_verify_task_types: uat-plan-generation`
   - `verification.auto_verify_task_types: uat-coverage-review`
3. **Edit `docs/ai-led-session-workflow.md`** — remove the
   "UAT Checklist Rule", "When UAT Is Required", and "E2E
   Coverage Before UAT" sections. Collapse rules 9-11 out of
   the authoritative rules list and renumber surviving rules
   (12-15 become 9-12). Remove any other UAT references
   discovered in the session 1 sweep.
4. **Edit `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`** to strip
   `dotnet build` / `dotnet test` references. Keep the API key
   export snippet, router import snippet, and pointer to the
   slimmer workflow doc.
5. **Playwright run** to confirm test infrastructure unchanged.
6. **Smoke-test the router** with a trivial routed call (any
   task type) to confirm the YAML still parses and the router
   loads cleanly after edits.
7. **Cross-provider session verification** via
   `route(task_type='session-verification')`. Include the
   diffs for the workflow doc and router-config so the verifier
   can confirm the cuts were clean.
8. **Commit + push + notify.** Message: "Session 2 of 3
   (repo-rework): remove .NET tree + UAT plumbing from
   router/workflow".

**Creates:**
`docs/session-sets/repo-rework/session-reviews/session-002.md`.
**Touches:** `ai-router/router-config.yaml`,
`docs/ai-led-session-workflow.md`, `CLAUDE.md`, `AGENTS.md`,
`GEMINI.md`.
**Deletes:** `src/`, `access-form-json.sln`.
**Ends with:** No .NET footprint. Router YAML free of UAT
entries. Workflow doc free of UAT-checklist orchestration.
Orchestrator instruction files reference only the slimmer
workflow.
**Progress keys:** `session-2/delete-dotnet`,
`session-2/router-yaml`, `session-2/workflow-doc`,
`session-2/orchestrator-files`, `session-2/playwright`,
`session-2/router-smoke`, `session-2/verification`,
`session-2/commit-push-notify`.

---

### Session 3 of 3: Documentation Rewrite + New Author-Facing Artifacts

**Steps:**

1. **Edit `docs/planning/project-guidance.md`** — remove "Human
   UAT Philosophy" Principle and "Human UAT And Checklist
   Editor" Convention. **Add** the new "Manual Review For
   Visual And Trust-Sensitive Output Changes" Principle (text
   per proposal §3e). Route the new principle's prose via
   `task_type='summarization'` with max_tier=1.
2. **Move UAT-specific lessons** from
   `docs/planning/lessons-learned.md` into a new
   `docs/planning/lessons-learned-archive.md` file. Lessons
   that generalize (per proposal §3f list) stay in the active
   file with their UAT example reworded — specifically, the
   "Verifier Truncation" lesson is rewritten with the example
   changed from "checklist JSON" to "any large included JSON".
3. **Rewrite `docs/planning/project-status.md`** to match the
   v2 proposal (per §3.1 sweep recommendation). Route via
   `task_type='summarization'` with the v2 proposal as input.
4. **Rewrite `README.md`** around the one-part architecture.
   Route via `task_type='summarization'` (Gemini Flash) with
   the v2 proposal and the current README as inputs. The new
   README's contributor section names the
   `scripts/update-dompurify.*` scripts and the quarterly
   refresh cadence.
5. **Seed `docs/form-author-guide.md`** with the attachment
   naming-convention pattern and external-service pointers per
   proposal §5a. Author directly (mechanical content following
   the proposal text); no router call needed.
6. **Seed `docs/planning/pdf-archival-upgrade.md`** as a
   one-page design stub for the future PDF/A-2b companion CLI.
   Reference the deterministic JSON checksum pattern from §5f.
7. **Create `scripts/update-dompurify.ps1` and
   `scripts/update-dompurify.sh`.** Both pin a specific
   DOMPurify version (latest stable at authoring time), record
   the expected SHA-256, and contain a placeholder note that
   the actual inlining sentinels arrive in set 6. Test that
   both scripts at least parse / run their `--help` path
   without error.
8. **Playwright run** to confirm test infrastructure unchanged.
9. **Cross-provider session verification.**
10. **Generate `change-log.md` for the `repo-rework` set**
    (last session of the set, per workflow Step 8) via
    `task_type='summarization'` with the activity log as
    input. This satisfies the "change-log on close"
    requirement.
11. **Commit + push + notify.** Message: "Session 3 of 3
    (repo-rework): docs rewrite + author-facing artifacts +
    set close".
12. **Step 9 reorganization review** (post-notify) per the
    workflow. The new "Manual Review" principle is the most
    likely reorganization candidate from this set; review for
    others.

**Creates:** `docs/planning/lessons-learned-archive.md`,
`docs/form-author-guide.md`,
`docs/planning/pdf-archival-upgrade.md`,
`scripts/update-dompurify.ps1`, `scripts/update-dompurify.sh`,
`docs/session-sets/repo-rework/change-log.md`,
`docs/session-sets/repo-rework/session-reviews/session-003.md`.
**Touches:** `docs/planning/project-guidance.md`,
`docs/planning/lessons-learned.md`,
`docs/planning/project-status.md`, `README.md`.
**Ends with:** Repo's narrative matches the v2 proposal.
Author-facing guide seeded. Update-DOMPurify maintenance
scripts in place. `repo-rework` set marked complete with a
change-log; workflow ready for set 2 (`batch-validation`) to
begin.
**Progress keys:** `session-3/project-guidance`,
`session-3/lessons-learned`, `session-3/project-status`,
`session-3/readme`, `session-3/form-author-guide`,
`session-3/pdf-archival-stub`, `session-3/dompurify-scripts`,
`session-3/playwright`, `session-3/verification`,
`session-3/change-log`, `session-3/commit-push-notify`,
`session-3/reorganization-review`.

---

## Maintenance Rules For This Session Set

- Each session's hard-deletion step must be disclosed in that
  session's verification prompt. The verifier will otherwise
  flag the deletion as a workflow violation (rule against
  "never delete only move").
- Each session that edits a Markdown file or schema must
  preserve the file's existing front matter (purpose, status,
  created-date) and not silently drop section headings.
- Session 1's sweep evidence is consumed by sessions 2 and 3.
  Session 2 must address all router/workflow-doc/orchestrator
  hits from the sweep; session 3 must address the doc/README
  hits. Any remaining hits after session 3 are a session-3
  closeout defect.
- The Playwright suite stays green across all three sessions.
  A red suite handed to the verifier wastes the call.

End of spec.
