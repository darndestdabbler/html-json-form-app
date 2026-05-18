# Superseded Session Sets

> This file is the lightweight manifest for session sets that have
> been hard-deleted from the working tree. It exists so the deleted
> work remains discoverable without requiring commit-archaeology.
> Format: one block per superseded set with the last in-tree commit
> hash, the reason, and the restore command.
>
> Created by Session 1 of the `repo-rework` session set per
> `docs/planning/rework-proposal.md` v2 §3b.

---

## `renderer-uat`

- **Removed:** 2026-05-18 in Session 1 of `repo-rework` (deletion
  commit follows `3d9dc98`).
- **Reason:** Superseded by the strategic redirect in
  `docs/planning/rework-proposal.md`. UAT-checklist execution is now
  the responsibility of the `uat-checklist-editor` sibling repo;
  UAT-DSL-to-Playwright generation lives in the `dabbler-uat-dsl`
  sibling repo. This repo no longer renders UAT checklists.
- **Last in-tree commit:** `3d9dc98` (the prelude commit; the next
  commit deletes the folder).
- **Restore (if ever needed):**
  ```
  git checkout 3d9dc98 -- docs/session-sets/renderer-uat/
  ```
- **Final state at removal:** session-set complete (`change-log.md`
  was present from earlier work).

## `renderer-uat-coverage`

- **Removed:** 2026-05-18 in Session 1 of `repo-rework` (deletion
  commit follows `3d9dc98`).
- **Reason:** Same as `renderer-uat` — UAT-checklist concern moved
  to sibling repos. This set had also added an `E2E-coverage-before-UAT`
  procedural layer that the v2 proposal removes (test coverage is
  still required, but as plain testing discipline rather than a
  UAT-pre-flight gate).
- **Last in-tree commit:** `3d9dc98` (the prelude commit).
- **Restore:**
  ```
  git checkout 3d9dc98 -- docs/session-sets/renderer-uat-coverage/
  ```
- **Final state at removal:** Session 3 of 13 complete; sessions
  4-13 unexecuted. Closed by the prelude with a `change-log.md`
  recording the supersession.

## `access-extractor`

- **Removed:** 2026-05-18 in Session 1 of `repo-rework` (deletion
  commit follows `3d9dc98`).
- **Reason:** The .NET Access-form extractor scope is dropped from
  the repo per the v2 proposal. The user is committing to a fully
  AI-led process for producing `.form.json` files; external systems
  with AI capability can emit the JSON directly. The
  `src/AccessFormJson.*` projects and `access-form-json.sln` that
  this set would have built are removed in Session 2.
- **Last in-tree commit:** `3d9dc98` (the prelude commit).
- **Restore:**
  ```
  git checkout 3d9dc98 -- docs/session-sets/access-extractor/
  ```
- **Final state at removal:** Spec authored; never executed. Closed
  by the prelude with a `change-log.md` recording the supersession.

---

## What is NOT in this manifest

- Session sets that completed normally (`form-schema-renderer`,
  `solution-setup`). Those have their own `change-log.md` in
  `docs/session-sets/<name>/` and are not deleted.
- Session sets that were cancelled (never executed, no equivalent
  work moved elsewhere). Those live in
  `docs/session-sets/_cancelled.md`. Cancelled sets are kept on disk
  with their spec intact; superseded sets (in this manifest) had
  their folders hard-deleted because their direction was actively
  replaced and their artifacts would have created noise.

End of manifest.
