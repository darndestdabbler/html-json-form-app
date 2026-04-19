# Renderer Human UAT Spec

> **Purpose:** Provide a human-executed UAT checklist for the JSON form
> renderer so a person can judge workflow clarity, visual polish, keyboard
> behavior, and save/reopen confidence across the sample forms.
> **Created:** 2026-04-17
> **Session Set:** `docs/session-sets/renderer-uat/`
> **Prerequisite:** `form-schema-renderer` complete for the final pass.
> Interim refreshes are expected whenever renderer behavior or sample forms
> change.
> **Workflow:** Single-session checklist generation and maintenance, followed
> by human execution in the checklist editor.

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

## Session Plan

### Session 1 of 1: Generate Renderer UAT Checklist and Hand Off

**Steps:**
1. Create a UAT checklist JSON for the renderer using the checklist-editor
   schema.
2. Cover the current renderer surfaces: open/save workflow, standard fields,
   repeating sections, tabbed sections, navigation, validation, accessibility
   basics, and overall polish.
3. Verify the checklist JSON loads correctly in the checklist editor.
4. Hand the checklist to the human for execution.

**Creates:** `renderer-uat-checklist.json`
**Ends with:** Checklist ready for human execution and future refreshes
