# Verification Round 1

## Verification Report

### Criterion 1: Topbar badge as link/cue to prefill-issues panel ✓

- **aria-controls="prefill-issues"** set on the `<button>` markup — correct.
- **Click handler** registered: `prefillIssuesBadge.addEventListener("click", focusPrefillIssuesPanel)`.
- **focusPrefillIssuesPanel()** first queries `.prefill-issues-button` inside the panel, calls `scrollIntoView` + `focus`; falls back to scrolling the panel itself if no buttons exist. Early-returns if panel is hidden.
- **Auto-hide**: `updatePrefillIssuesBadge(0, 0)` is called in both early-exit paths of `updatePrefillIssuesPanel` (formData null, totalIssues === 0). The function sets `prefillIssuesBadge.hidden = true` when `!totalIssues`. On submitted forms with purged flags, totalIssues will be 0 → badge hidden.

### Criterion 2: .is-submitted mutual exclusivity ✓

| Condition | has-errors | is-clean | is-submitted |
|---|---|---|---|
| errors or AI-suggested | true | false | false |
| canSubmit && !submitted | false | true | false |
| canSubmit && submitted | false | false | true |
| !canSubmit && submitted (invalid submitted form) | true | false | false |

Mutual exclusivity holds in all branches. The `canSubmit` guard prevents `is-submitted` from co-occurring with `has-errors`, and the `!isSubmitted` guard prevents it from co-occurring with `is-clean`.

Empty form path strips all three: `validationSummary.classList.remove("is-clean", "has-errors", "is-submitted")` before the early return.

### Criterion 3: Regression tests exercise the 5b contract ✓

Both tests in `'Submitted-form regression guard'`:
- Start from `buildAiPrefilledFixture()` (session 2 helper containing `requiresHumanReview: true` fields).
- Perform confirm-all → submit → capture download → `download.saveAs()` → read file back → `JSON.parse` → verify `"requiresHumanReview"` string absent and `status === "submitted"`.
- Navigate to fresh page → re-open the saved file → assert panel hidden, badge hidden, review-badge hidden, no `.is-ai-suggested` fields, no `.field-review` elements.
- `summarySubmittedState` additionally asserts `is-submitted` class present, `is-clean` and `has-errors` absent, headline = `"Form submitted."`.

Both tests round-trip through actual filesystem download, not in-memory state.

### Criterion 4: No existing behavior regressed ✓

- **Prefill panel**: show/hide logic untouched; `updatePrefillIssuesBadge()` calls are purely additive at the end of existing code paths.
- **Review badge**: `updateReviewBadge()` call in `updateValidationSummary()` unchanged.
- **Submit gating**: `footerSubmitButton.disabled = !canSubmit` preserved; `canSubmit` definition moved up 5 lines for reuse but the formula `!hasErrors && !hasMissing && !hasAiSuggested` is identical.
- **Print**: `#prefill-issues-badge` lives inside `.topbar-controls` inside the topbar `<header>`, which is already hidden by the existing `@media print` rule. Badge inherits that hiding.

### Criterion 5: CSS palette consistency ✓

- **prefill-issues-badge**: `rgba(185, 28, 28, *)` border/background/focus + `#7f1d1d` text — matches the existing `has-errors` palette on `#validation-summary` (`rgba(185, 28, 28, 0.08)` background, `rgba(185, 28, 28, 0.35)` border).
- **is-submitted**: `rgba(37, 99, 235, 0.35)` border + `rgba(37, 99, 235, 0.08)` background — `#2563eb` is the same blue used for `status-pill[data-status='submitted']`.

### Criterion 6: Anything missing for set close

Nothing missing in the code diff. The orchestrator-level deliverables (`change-log.md`, `session-003.md`) are outside this diff's scope and called out in the session plan as orchestrator tasks.

---

**VERIFIED**
