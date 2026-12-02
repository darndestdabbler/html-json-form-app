# Cancelled Session Sets

> This file is the manifest for session sets that were authored but
> never executed and have been cancelled. Their folders are retained
> on disk; their specs are preserved for historical reference. There
> is no replacement session set or, where there is, the original work
> intent has shifted enough that the original spec is no longer the
> path forward.
>
> This manifest is the lighter-weight sibling of `_superseded.md`:
> superseded sets had their folders hard-deleted because their
> direction was actively replaced and the artifacts would have been
> noise; cancelled sets are kept because the spec text is still
> informative.
>
> Created by Session 3 of the `repo-rework` session set per the
> distinction between "superseded" and "cancelled" status.

---

## `documentation`

- **Cancelled:** 2026-05-18 in Session 3 of `repo-rework`.
- **Reason:** Spec authored 2026-04-14
  (`docs/session-sets/documentation/spec.md`) was never executed. Its
  scope — README rewrite for an audience that included Microsoft
  Access form designers, and code comments across the .NET extractor
  + renderer — is stale in two ways: the Access extractor was removed
  in Session 2 of `repo-rework`, and the README rewrite for the
  post-rework one-part architecture was delivered directly by Session
  3 of `repo-rework`.
- **State:** `lifecycleState: cancelled`, `status: cancelled`,
  `change-log.md` written. Folder retained on disk; the spec is
  preserved for historical reference.
- **Replacement:** None. The relevant documentation work was folded
  into `repo-rework` Session 3 (README rewrite, project-status
  rewrite, guidance updates).

## `accessibility`

- **Cancelled:** 2026-05-18 in Session 3 of `repo-rework`.
- **Reason:** Spec authored 2026-04-14
  (`docs/session-sets/accessibility/spec.md`) was never executed.
  Its WCAG 2.1 AA audit-and-remediate scope is reshaped by the
  planned `a11y-hardening` session set (`docs/planning/rework-proposal.md`
  v2 §5g, §6 set 3), which sequences axe-core integration, region-
  and workflow-level focus/tab-order assertions, and print-mode
  a11y. The commitment to AA stays; the path to it is reshaped
  enough that the original spec is no longer the path forward.
- **State:** `lifecycleState: cancelled`, `status: cancelled`,
  `change-log.md` written. Folder retained on disk; the spec is
  preserved for historical reference.
- **Replacement:** Planned `a11y-hardening` session set (to be
  scaffolded post-rework).

---

## Restoring a cancelled set as active

If a cancelled set's direction becomes relevant again, edit its
`session-state.json` back to `status: not-started` /
`lifecycleState: null` and rewrite the spec to match the current
direction. Remove the corresponding entry from this manifest.

End of manifest.
