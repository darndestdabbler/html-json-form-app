# Verification Round 1

**VERIFIED**

All three `spec.md` files and all three `session-state.json` files pass every verification claim. One Minor observation is noted below for transparency; it does not block the verdict.

---

## Per-Spec Confirmation

### `batch-validation/spec.md`

| Claim | Result | Notes |
|---|---|---|
| 1. Session count matches §6 | ✅ | 3 sessions declared, §6 says 3 |
| 2. Scope matches §5b | ✅ | Load-time `revalidateAllFields()`, pre-fill issues panel, three new operators, `requiresHumanReview` flag, purge-on-submit lifecycle, regression guard — all present. No deferred items (file/signature, CSV-EAV) pulled in. |
| 3. Steps + progress keys | ✅ | All three sessions carry numbered steps, Creates, Touches, Ends With, and `session-N/`-prefixed progress keys. |
| 4. Routed calls named | ✅ | `route(task_type="test-generation")` in sessions 1 and 2; `route(task_type="summarization", max_tier=1)` for change-log in session 3; `route(task_type="session-verification")` in all three. |
| 5. Manual review correctly scoped | ✅ | "Manual review checkpoint is NOT required for this set" — correct for set 2. |
| 6. Maintenance Rules | ✅ | Explicitly states no deletion or rename; names Playwright pass-condition including the new `batch-validation.spec.js`. |
| 7. Executable plan | ✅ | Each session's steps are concrete enough for a cold-start orchestrator to execute from spec + proposal alone. |
| 8. No unauthorized additions | ✅ | `requiresHumanReview` (§5b), three operators (§5b), all traced. See Minor observation below for one design inference. |
| 9. session-state.json | ✅ | All fields conform; `totalSessions: 3` matches. |
| 10. No silent §10 adoption | ✅ | Q3 (framing) and Q6 (`provenance` array alternative) are not silently adopted; the spec follows the proposal's per-field flag design. |

#### Minor observation — `batch-validation`

**Claim 2 / Claim 8 · batch-validation · Minor**

Feature 2 says: *"The submit action is blocked while any `requiresHumanReview` flag remains."* The proposal (§5b) describes a **purge-on-submit** mechanism (*"On Save & Mark Submitted, the flags are purged from the saved JSON"*) but does not explicitly mandate a **submit-block**. Both mechanisms appear in the spec, making the purge effectively a defensive backup — in normal flow, flags are already cleared before submit becomes available, so the purge would strip nothing.

This is a reasonable UX inference from the proposal's statement that *"submission is the human certification"* (blocking ensures the certification is meaningful), and the downstream contract (no flags in submitted forms) is preserved either way. It does not constitute scope drift.

**Suggested action (optional):** Add a one-sentence note in Feature 2's Scope acknowledging the dual mechanism, e.g.: *"The submit-block is the UX guard; the purge is a defensive data-integrity backup that executes on the same code path."* This helps the implementing orchestrator understand the intent rather than wondering why the purge exists alongside the block.

---

### `a11y-hardening/spec.md`

| Claim | Result | Notes |
|---|---|---|
| 1. Session count matches §6 | ✅ | 2 sessions declared, §6 says 2 |
| 2. Scope matches §5g | ✅ | `@axe-core/playwright`, per-sample scan (serious/critical = fail, lower = warning), region-level focus assertions (fieldId order, repeating-row controls outside primary sequence), workflow-level assertions (first-interaction, completed-form), cross-section traversal explicitly not asserted, focus-visibility 3:1 custom assertion, print-mode 9pt + AA contrast, README WCAG 2.1 AA commitment — all present and faithful. Access-code gate case correctly deferred to set 5. |
| 3. Steps + progress keys | ✅ | Both sessions carry full metadata blocks with `session-N/`-prefixed keys. |
| 4. Routed calls named | ✅ | `route(task_type="test-generation")` in session 1; `route(task_type="summarization", max_tier=1)` for README prose and change-log in session 2; verification calls in both. |
| 5. Manual review correctly scoped | ✅ | "Manual review checkpoint is NOT required for this set" — correct for set 3. |
| 6. Maintenance Rules | ✅ | "No deletion or schema-field rename in this set"; Playwright pass-condition names axe-core severity threshold, tab-order, focus-visibility, and print-mode as hard failures. |
| 7. Executable plan | ✅ | Steps are concrete. Session 1 covers axe-core + focus; session 2 covers print-mode + focus-visibility helper + README. A cold-start orchestrator can execute. |
| 8. No unauthorized additions | ✅ | No schema changes. Renderer edits limited to whatever is needed to pass the new assertions (explicitly scoped in Maintenance Rules). |
| 9. session-state.json | ✅ | All fields conform; `totalSessions: 2` matches. |
| 10. No silent §10 adoption | ✅ | Q2 (single-file question re: axe-core) is not triggered — axe-core is a dev dependency, not inlined in the renderer. |

No issues.

---

### `print-and-archive/spec.md`

| Claim | Result | Notes |
|---|---|---|
| 1. Session count matches §6 | ✅ | 2 sessions declared, §6 says 2 |
| 2. Scope matches §5f | ✅ | Print stylesheet hardening (one-page-per-section, header repetition, hidden nav/topbar, label-value pair preservation), "Print / Save as PDF" button via `window.print()`, rendered-footer provenance (formTitle, submittedBy, rendering timestamp, SHA-256 state checksum), `deterministicStringify(obj)` helper, optional "Export for archive" two-step flow (`archivedAt` metadata mutation), upgrade-path documentation reference, manual-review checkpoint — all present and faithful. Reviewer-driven correction (no metadata mutation on plain print) is prominently surfaced in the Project Overview. |
| 3. Steps + progress keys | ✅ | Both sessions carry full metadata blocks. Session 2 has 14 progress keys for 13 steps (the export flow is split into `export-button` + `export-dialog`); this is granularity, not a mismatch. |
| 4. Routed calls named | ✅ | `route(task_type="test-generation")` in session 1; `route(task_type="summarization", max_tier=1)` for README delta and change-log in session 2; verification calls in both. |
| 5. Manual review correctly scoped | ✅ | "Manual review checkpoint is MANDATORY for this set" — correct for set 4. Session 2 step 10 spells out the procedure (serve locally, load sample, print, confirm footer/layout/chrome, Export for archive, confirm dialog clarity + `archivedAt` + output professionalism, record go/no-go). |
| 6. Maintenance Rules | ✅ | "`archivedAt` is additive — no deletion, no rename"; "The metadata-mutation rule is load-bearing" (plain Print never mutates); Playwright pass-condition distinguishes structural hard failures from visual judgment reserved for manual review. |
| 7. Executable plan | ✅ | Session 1 covers stylesheet + deterministicStringify + checksum + footer + Print button. Session 2 covers archivedAt schema + Export flow + manual review. The manual-review procedure is detailed enough to follow without re-designing. |
| 8. No unauthorized additions | ✅ | `archivedAt` (§5f), `deterministicStringify` (§5f), Print button (§5f), Export-for-archive (§5f) — all traced. The `deterministicStringify` spec matches the design stub reference at `pdf-archival-upgrade.md` per §5f. |
| 9. session-state.json | ✅ | All fields conform; `totalSessions: 2` matches. |
| 10. No silent §10 adoption | ✅ | Q5 (PDF/A deferral) is not silently adopted — the spec follows the "print first, harden later" direction and references the design stub as a deferred upgrade. |

No issues.

---

## Cross-cutting checks

| Check | Result |
|---|---|
| All three specs mirror `repo-rework/spec.md` structure (frontmatter blockquote, Project Overview, per-feature Scope + Standards, numbered Session Plan, Maintenance Rules, "End of spec.") | ✅ |
| All three frontmatter blockquotes cite the corresponding §5x section as the design source-of-truth | ✅ |
| No spec introduces renderer code, schema code, or test code changes (docs-only session) | ✅ |
| Playwright suite green (9 passed, 0 failures) | ✅ |
| No hard deletions performed; no verifier disclosure needed | ✅ |
| §10 open questions are not silently committed in any spec | ✅ |
