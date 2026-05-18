# Session 1 Stale-Reference Sweep — Evidence

> Generated 2026-05-18 by Session 1 of the `repo-rework` session set
> per the v2 proposal §3.1. This file is consumed by:
> - Session 1's verification prompt (the verifier confirms the
>   inventory is plausible and complete).
> - Sessions 2 and 3 as the work list. Session 2 owns the code +
>   workflow/router hits; session 3 owns the docs + samples hits.
>
> Disposition codes:
> - **AUTO-1** — disappears when Session 1 deletes the three
>   superseded session-set folders. No further work needed.
> - **AUTO-2** — disappears when Session 2 deletes `src/` and
>   `access-form-json.sln`.
> - **S2-EDIT** — Session 2 target. Code, workflow, router, or
>   orchestrator-instruction edits.
> - **S3-EDIT** — Session 3 target. Documentation, README, sample
>   files, schema metadata.
> - **EXPECTED** — match is in this file itself, the rework
>   proposal, or another file authored as part of the rework. Not
>   stale.

---

## Term group 1: `access-form-json`, `AccessFormJson`, `Access form`, `Access Form Extractor`

| File | Disposition | Notes |
|---|---|---|
| `docs/session-sets/access-extractor/change-log.md` | AUTO-1 | Deleted in Session 1. |
| `docs/session-sets/repo-rework/spec.md` | EXPECTED | This rework's spec. |
| `docs/planning/rework-proposal.md` | EXPECTED | The proposal itself. |
| `docs/session-sets/renderer-uat-coverage/activity-log.json` | AUTO-1 | Deleted in Session 1. |
| `docs/session-sets/renderer-uat-coverage/renderer-uat-coverage-uat-checklist.json` | AUTO-1 | Deleted in Session 1. |
| `renderer/samples/simple-contact.form.json` | S3-EDIT | `createdBy: "AccessFormJson.Extractor"` — change to a neutral sample author value (e.g., `html-json-form-app sample`). |
| `docs/session-sets/renderer-uat/activity-log.json` | AUTO-1 | Deleted in Session 1. |
| `docs/session-sets/renderer-uat/renderer-uat-checklist.json` | AUTO-1 | Deleted in Session 1. |
| `schemas/form-schema.json` | S3-EDIT | Schema `title: "AccessFormJson Form Definition"` — rename to `Form Definition` (or similar). |
| `renderer/samples/expense-report.form.json` | S3-EDIT | Same `createdBy` issue as above. |
| `renderer/samples/branded-contact.form.json` | S3-EDIT | Same `createdBy` issue. |
| `renderer/samples/employee-onboarding.form.json` | S3-EDIT | Same `createdBy` issue. |
| `docs/session-sets/form-schema-renderer/activity-log.json` | LEAVE | Historical record of a closed set. Do not edit per workflow rule (review files are immutable). |
| `docs/session-sets/access-extractor/spec.md` | AUTO-1 | Deleted in Session 1. |
| `docs/session-sets/form-schema-renderer/spec.md` | LEAVE | Closed set; historical. |
| `docs/session-sets/solution-setup/activity-log.json` | LEAVE | Closed set; historical. |
| `docs/session-sets/solution-setup/change-log.md` | LEAVE | Closed set; historical. |
| `README.md` | S3-EDIT | Full README rewrite per proposal §3 + sweep recommendation. |
| `docs/session-sets/solution-setup/session-reviews/session-002.md` | LEAVE | Verifier output; immutable. |
| `access-form-json.sln` | AUTO-2 | Deleted in Session 2. |
| `src/AccessFormJson.Discovery/README.md` | AUTO-2 | Deleted in Session 2 with parent. |
| `src/AccessFormJson.Extractor/Program.cs` | AUTO-2 | Deleted in Session 2. |
| `src/AccessFormJson.Extractor/AccessFormJson.Extractor.csproj` | AUTO-2 | Deleted in Session 2. |
| `src/AccessFormJson.Contracts/FormDefinition.cs` | AUTO-2 | Deleted in Session 2. |
| `docs/session-sets/solution-setup/spec.md` | LEAVE | Closed set; historical. |
| `docs/session-sets/documentation/spec.md` | S3-EDIT | Spec was never executed but describes a stale direction. Either rewrite to match new direction or close as superseded with a change-log. Session 3 decides. |
| `docs/session-sets/accessibility/spec.md` | S3-EDIT | Same situation — never executed, stale direction. Session 3 decides (likely close as superseded; new `a11y-hardening` set will be its replacement). |

## Term group 2: `uat-`, `UAT`, `checklist`, `human-uat`

| File | Disposition | Notes |
|---|---|---|
| `docs/session-sets/access-extractor/change-log.md` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat-coverage/change-log.md` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/repo-rework/activity-log.json` | EXPECTED | Records the prelude work. |
| `ai-router/router-metrics.jsonl` | EXPECTED | Records the prelude routed calls. |
| `docs/session-sets/renderer-uat-coverage/session-state.json` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/repo-rework/spec.md` | EXPECTED | This spec. |
| `docs/planning/rework-proposal.md` | EXPECTED | The proposal. |
| `docs/session-sets/renderer-uat-coverage/activity-log.json` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat-coverage/session-reviews/session-003.md` | AUTO-1 | Deleted Session 1. |
| `tests/simple-contact.spec.js` | S2-EDIT | Vestigial `// UAT item:` comments at lines 74 and 92. Remove. |
| `docs/session-sets/renderer-uat-coverage/renderer-uat-coverage-uat-checklist.json` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat-coverage/session-reviews/session-002.md` | AUTO-1 | Deleted Session 1. |
| `tests/navigation.spec.js` | S2-EDIT | Check for and remove any `// UAT item:` comments. |
| `docs/session-sets/renderer-uat-coverage/issue-logs/session-001.json` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat-coverage/session-reviews/session-001.md` | AUTO-1 | Deleted Session 1. |
| `tests/open-and-save.spec.js` | S2-EDIT | Check for and remove any `// UAT item:` comments. |
| `docs/session-sets/renderer-uat-coverage/spec.md` | AUTO-1 | Deleted Session 1. |
| `docs/planning/lessons-learned.md` | S3-EDIT | UAT lessons move to lessons-learned-archive.md per proposal §3f. |
| `docs/session-sets/renderer-uat/activity-log.json` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat/change-log.md` | AUTO-1 | Deleted Session 1. |
| `docs/planning/project-guidance.md` | S3-EDIT | Remove Human UAT Philosophy + Human UAT And Checklist Editor sections per proposal §3e. ADD new Manual Review principle. |
| `docs/planning/project-status.md` | S3-EDIT | Rewrite to match v2 proposal. |
| `GEMINI.md`, `AGENTS.md`, `CLAUDE.md` | S3-EDIT | Strip UAT references per proposal §3g. |
| `docs/ai-led-session-workflow.md` | S2-EDIT | Remove UAT sections + rules 9-11; renumber per proposal §3d. |
| `ai-router/router-config.yaml` | S2-EDIT | Remove UAT task type entries per proposal §3c. |
| `docs/session-sets/renderer-uat/session-reviews/session-004.md` | AUTO-1 | Deleted Session 1. |
| `scripts/verify_session.py` | S2-EDIT | Script-level UAT references; review and either remove or generalize. |
| `docs/session-sets/renderer-uat/spec.md` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/form-schema-renderer/change-log.md` | LEAVE | Closed set; historical. |
| `docs/session-sets/form-schema-renderer/activity-log.json` | LEAVE | Closed set; historical. |
| `docs/session-sets/form-schema-renderer/issue-logs/session-004.json` | LEAVE | Closed set; historical. |
| `docs/session-sets/form-schema-renderer/session-reviews/session-004.md` | LEAVE | Verifier output; immutable. |
| `renderer/README.md` | S3-EDIT | Sweep for UAT references; align with new direction. |
| `docs/session-sets/form-schema-renderer/session-reviews/session-003.md` | LEAVE | Verifier output; immutable. |
| `docs/session-sets/form-schema-renderer/spec.md` | LEAVE | Closed set; historical. |
| `docs/session-sets/accessibility/spec.md` | S3-EDIT | Same as group 1 — never-executed spec, stale direction. |

## Term group 3: `dotnet build`, `dotnet test`, `.sln`, `.csproj`

| File | Disposition | Notes |
|---|---|---|
| `docs/session-sets/repo-rework/spec.md` | EXPECTED | This spec mentions the targets to remove. |
| `docs/planning/rework-proposal.md` | EXPECTED | The proposal. |
| `docs/session-sets/renderer-uat-coverage/activity-log.json` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat-coverage/spec.md` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/renderer-uat/activity-log.json` | AUTO-1 | Deleted Session 1. |
| `docs/ai-led-session-workflow.md` | S2-EDIT | Remove dotnet build/test references. |
| `scripts/verify_session.py` | S2-EDIT | Check for and remove dotnet references. |
| `docs/session-sets/form-schema-renderer/activity-log.json` | LEAVE | Historical. |
| `docs/session-sets/access-extractor/spec.md` | AUTO-1 | Deleted Session 1. |
| `docs/session-sets/form-schema-renderer/spec.md` | LEAVE | Historical. |
| `docs/session-sets/form-schema-renderer/session-reviews/session-001.md` | LEAVE | Verifier output; immutable. |
| `docs/session-sets/solution-setup/activity-log.json` | LEAVE | Historical. |
| `docs/session-sets/solution-setup/change-log.md` | LEAVE | Historical. |
| `README.md` | S3-EDIT | Full rewrite. |
| `access-form-json.sln` | AUTO-2 | Deleted Session 2. |
| `src/AccessFormJson.Discovery/README.md` | AUTO-2 | Deleted with parent. |
| `src/AccessFormJson.Extractor/AccessFormJson.Extractor.csproj` | AUTO-2 | Deleted with parent. |
| `docs/session-sets/solution-setup/spec.md` | LEAVE | Historical. |
| `docs/session-sets/documentation/spec.md` | S3-EDIT | Never-executed; address with session 3's decision on the stale specs. |

## Term group 4: `renderer-uat`, `renderer-uat-coverage`, `access-extractor`

(Most matches overlap with group 1/2; reporting only file-level matches not already covered.)

| File | Disposition | Notes |
|---|---|---|
| `docs/session-sets/renderer-uat/session-state.json` | AUTO-1 | Deleted Session 1. |
| `schemas/README.md` | S3-EDIT | References to renderer-uat/access-extractor session sets in schema docs. |

---

## Summary by target session

- **Session 1 (this session) auto-resolves:** ~24 file hits (all
  files inside the three deleted folders).
- **Session 2 targets** (5 files): `tests/simple-contact.spec.js`,
  `tests/navigation.spec.js`, `tests/open-and-save.spec.js`,
  `docs/ai-led-session-workflow.md`, `ai-router/router-config.yaml`,
  `scripts/verify_session.py`. Plus the `src/` + `.sln` deletions.
- **Session 3 targets** (~12 files): the four `renderer/samples/*.form.json`,
  `schemas/form-schema.json` (title), `schemas/README.md`,
  `renderer/README.md`, `README.md`, `docs/planning/*.md` (three
  files), `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, plus the two
  never-executed specs in `docs/session-sets/documentation/`
  and `docs/session-sets/accessibility/`.
- **LEAVE** entries are immutable per workflow rule (verifier
  outputs, completed session-set artifacts).

No hits outside these categories. Sweep complete.
