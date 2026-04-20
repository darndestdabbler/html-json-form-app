# Renderer Human UAT Spec

> **Purpose:** Provide a human-executed UAT checklist for the JSON form
> renderer so a person can judge workflow clarity, visual polish, keyboard
> behavior, and save/reopen confidence across the sample forms.
> **Created:** 2026-04-17
> **Session Set:** `docs/session-sets/renderer-uat/`
> **Prerequisite:** `form-schema-renderer` complete for the final pass.
> Interim refreshes are expected whenever renderer behavior or sample forms
> change.
> **Workflow:** Multi-session renderer follow-up driven by completed human
> UAT, with checklist refreshes and a final human re-run in the checklist
> editor.

---

## Context

This repository's renderer is intentionally zero-install and client-side only:
one HTML file, portable `.form.json` documents, and no backend. Automated
checks can confirm build health and core browser behavior, but human UAT is
still needed for the parts that make the renderer trustworthy in practice:

- visual hierarchy and readability
- workflow clarity while opening, editing, and saving forms
- navigation feel across standard, repeating, and tabbed layouts
- validation/message clarity
- keyboard and accessibility basics

This UAT set is meant to stay current as the renderer evolves. Sessions that
change renderer behavior, sample forms, validation, accessibility, or save/open
workflow should update this session set's `spec.md` and checklist JSON before
they end.

## UAT Findings (2026-04-20)

The first completed human UAT pass confirmed that the renderer's core field
rendering, validation feedback, tabbed sections, repeating sections, print
layout, keyboard flow, and overall product confidence are in a good place.
The strongest feedback focused instead on the application shell and the save
workflow around the renderer itself.

Key findings from `renderer-uat-checklist.json`:

- The startup and open-state experience should be simplified so the primary
  shell reads more like a focused form workspace and less like a demo surface.
- The left navigation pattern should more closely match the UAT Checklist
  Editor: fixed on desktop, visually calmer, and paired with a main form
  canvas that uses the remaining horizontal space.
- The renderer should acknowledge successful saves with an explicit status
  cue such as a toast or comparable inline confirmation.
- Draft save behavior needs re-checking when cross-field validation errors are
  present. Human feedback reported uncertainty about whether a saved report
  actually persisted in that scenario.
- Branding support is now a concrete requirement direction: custom logo,
  limited theme colors, and branded instructional framing should be supported.
- Future validation work should consider repeating-row rules such as ensuring
  each expense date falls within the trip date range.
- Longer-range integration ideas surfaced around optional email submission and
  external digital-signature workflows, but those remain outside the renderer's
  current zero-backend scope.

## What This UAT Covers

The checklist focuses on hands-on behavior a human should judge directly:

- opening the renderer and loading sample `.form.json` files
- confidence in form title/description/status presentation
- layout quality for standard, repeating, and tabbed sections
- clarity of navigation targets and active-state behavior
- validation and inline guidance quality
- save, reopen, and submission confidence
- keyboard/focus visibility and basic accessibility impressions

It intentionally avoids code review and schema conformance work already handled
by implementation sessions and external verification.

## How To Execute

1. Make sure the renderer work you want to review is present locally.
   For the final pass, this means `form-schema-renderer` is complete.

2. Start a simple local server from the repo root:
   ```bash
   python -m http.server 8765
   ```

3. Open the renderer in Chrome or Edge:
   ```text
   http://127.0.0.1:8765/renderer/index.html
   ```

4. Open the checklist in the UAT editor:
   `https://darndestdabbler.github.io/uat-checklist-editor/`

5. Load:
   `docs/session-sets/renderer-uat/renderer-uat-checklist.json`

6. Use these sample files during the review:
   - `renderer/samples/simple-contact.form.json`
   - `renderer/samples/expense-report.form.json`
   - `renderer/samples/employee-onboarding.form.json`

7. Work through each checklist item. Mark Pass/Fail and record concrete
   feedback in the checklist JSON itself.

8. Save the completed checklist JSON back to the same path.

## Maintenance Rule For Future Sessions

Any session that changes the renderer, sample forms, or human-facing form
behavior should review this session set before completion and update:

- this `spec.md` if prerequisites, setup steps, covered workflows, or guidance
  changed
- `renderer-uat-checklist.json` if expected UX, validation behavior,
  accessibility expectations, or sample-form coverage changed

If no changes are needed, the session should say so explicitly in its summary
or activity log entry.

When future sessions review this UAT set, treat the 2026-04-20 findings as
the current UX backlog baseline. Any session that addresses one of the findings
above should update both this spec and the checklist expectations so later UAT
passes test the new intended behavior rather than the older shell design.

## Recommended Follow-up Work

### Near-Term Implementation

The session plan below converts the completed UAT feedback into sequential
renderer work: first simplify the shell and navigation layout, then improve
save confidence, then add branding support, and finally extend validation and
refresh the human checklist for a second review pass.

### Longer-Term Integration Ideas

- Consider optional submission affordances such as email-oriented delivery if
  they can be added without undermining the renderer's zero-install model.
- Keep future signature and approval metadata extensible enough to integrate
  with an external digital-signature service later, including multiple
  signer-role states and signature-verification references.

## Session Plan

This follow-up plan addresses the completed 2026-04-20 human UAT findings.
Sessions are ordered so the renderer shell changes land before branding and
checklist refresh work, while larger backend-oriented ideas remain deferred.

### Session 1 of 4: Simplify Shell Layout and Navigation

**Steps:**
1. Refactor `renderer/index.html` so the primary desktop layout becomes a
   simpler two-pane workspace: fixed left navigation plus a main form canvas
   that uses the remaining horizontal space.
2. Simplify the startup and open-state framing so the eye is drawn first to
   the current form and the primary actions rather than to multiple competing
   controls.
3. Adjust desktop navigation styling to align more closely with the UAT
   Checklist Editor pattern called out in human feedback, including calmer
   sizing and hierarchy.
4. Preserve the narrow-screen/mobile navigation behavior while ensuring the
   revised shell still works responsively.

**Creates:** None
**Touches:** `renderer/index.html`
**Ends with:** The renderer opens into a simpler, more focused workspace with
desktop navigation fixed on the left and the form rendered in the main canvas.
**Progress keys:** `session-1/layout-shell`, `session-1/fixed-navigation`,
`session-1/empty-state`, `session-1/responsive-shell`

---

### Session 2 of 4: Improve Save Confidence and Workflow Clarity

**Steps:**
1. Review and, if needed, correct draft-save behavior so `Save` continues to
   work even when validation or cross-field errors are present.
2. Keep `Save & Mark Submitted` gated on a clean form while making the
   distinction between draft save and submitted save clearer in the UI.
3. Add explicit save confirmation feedback, such as a toast or comparable
   inline status cue, that tells the user a save completed successfully.
4. Re-test save and reopen behavior with the expense-report sample so the
   uncertainty reported in UAT is resolved by direct regression coverage.

**Creates:** None
**Touches:** `renderer/index.html`
**Ends with:** Saving work-in-progress feels trustworthy, successful saves are
acknowledged clearly, and submitted-save behavior remains intentionally
stricter than draft save.
**Progress keys:** `session-2/draft-save`, `session-2/submit-distinction`,
`session-2/save-feedback`, `session-2/save-regression`

---

### Session 3 of 4: Add Branding and Themed Shell Support

**Steps:**
1. Extend the `.form.json` contract with an optional branding/theming model
   that supports a custom logo, one- to three-color palette values, and
   branded instructional framing for the renderer shell.
2. Update `renderer/index.html` to apply the branding metadata when present
   while preserving sensible defaults for unbranded forms.
3. Update schema documentation and sample-form coverage so branding behavior
   is documented and easy to exercise in future sessions.
4. Keep the branding model intentionally lightweight so it supports the UAT
   request without committing the renderer to a large theming system.

**Creates:** `renderer/samples/branded-contact.form.json`
**Touches:** `schemas/form-schema.json`, `schemas/README.md`,
`renderer/index.html`
**Ends with:** Forms can optionally supply lightweight branding metadata that
changes the renderer shell with a logo, themed colors, and branded guidance.
**Progress keys:** `session-3/branding-schema`, `session-3/branding-renderer`,
`session-3/branding-docs`, `session-3/branding-sample`

---

### Session 4 of 4: Extend Validation Coverage and Refresh Human UAT

**Steps:**
1. Extend validation behavior to support the requested repeating-row rule in
   the expense report: each expense date must fall within the trip start/end
   date range.
2. Update the relevant sample form and any renderer/schema documentation so
   the new validation shape is explicit and reproducible.
3. Refresh `renderer-uat-checklist.json` to cover the simplified shell,
   fixed navigation, save confirmation, branding behavior, and the new
   repeating-row validation expectation.
4. Verify the refreshed checklist still loads correctly in the UAT Checklist
   Editor and hand it back to the human for the follow-up UAT pass.

**Creates:** None
**Touches:** `renderer/index.html`, `renderer/samples/expense-report.form.json`,
`schemas/README.md`, `docs/session-sets/renderer-uat/renderer-uat-checklist.json`
**Ends with:** The renderer supports the new repeating-row validation rule and
the UAT checklist is updated for a second human review focused on the resolved
findings.
**Progress keys:** `session-4/repeating-validation`,
`session-4/expense-sample-update`, `session-4/checklist-refresh`,
`session-4/checklist-handoff`
