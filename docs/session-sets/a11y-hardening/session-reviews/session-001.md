# Verification Round 1

**VERIFIED**

The session 1 deliverables are well-aligned with `rework-proposal.md` §5g and the session spec. All seven verifier checklist items pass. Two minor notes and one suggestion follow — none block the session.

---

1. **Minor** — `tests/a11y.spec.js`, repeating-section test (~line 130–140)
   The spec says "Repeating-row controls (add row / remove row) are reachable from inside the row's last field." The `tabIndex >= 0 && !disabled` reachability assertion is applied only to `addRow`; `removeRow` gets a visibility check but no reachability check. This is defensible (remove may be disabled on a single-row fixture), but for parity with the spec language, adding the same `tabIndex >= 0` check to `removeRow` (without the `!disabled` guard) would be more complete — or an explicit inline comment noting the single-row rationale.

2. **Minor** — `tests/a11y.spec.js`, `visitedFieldIdsViaTab` (~line 60–73)
   If focus escapes the section entirely (e.g., Tab lands on a non-field element like a section nav button or an add-row button), `focusedFieldDescriptor` returns `{ fieldId: null }`. The dedup logic (`visited[visited.length - 1] !== fieldId`) would push `null`, then subsequent non-field elements would *not* push additional `null` entries (deduped). This means a single stray focus stop mid-section collapses into one `null` in the visited array and the assertion fails with a clear diff — correct behavior. No fix needed; noting for completeness that the failure message in that scenario would show `null` in the array without explaining *which* element captured focus. A future improvement could log the non-field element's tag/id.

3. **Suggestion** — `tests/a11y.spec.js`, completed-form test (~line 169–175)
   The assertion `expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe('footer-save-button')` is tightly coupled to the element ID. This is fine today and matches the inline comment's rationale. If future sessions rename or relocate these controls, the failure will be clear, but consider extracting the two IDs into constants at the top of the file (alongside `SAMPLES`) so they're easy to update in one place.

---

**Summary of checklist items:**

| # | Check | Result |
|---|-------|--------|
| 1 | §5g scope coverage (axe-core + region + workflow, no-gate) | ✅ |
| 2 | Axe-core calibration (wcag2a/aa/21a/21aa, fail serious/critical, warn minor/moderate) | ✅ |
| 3 | Same user entry points (Open button + filechooser, no direct routes) | ✅ |
| 4 | Renderer edits minimal and justified (4 contrast/a11y fixes) | ✅ |
| 5 | Language-drift notes documented with resilient assertion framing | ✅ |
| 6 | No impact-level misconfiguration | ✅ |
| 7 | Nothing in session-1 scope missing; session-2 items correctly deferred | ✅ |
