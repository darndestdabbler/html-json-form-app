# Verification Round 1

## Review

### Scope alignment with §5f and session 1 steps

| Step | Status | Notes |
|------|--------|-------|
| 1. Re-read §5f | ✅ | Self-disclosures reference the proposal throughout |
| 2. Audit existing `@media print` | ✅ | Diff shows additions to the existing hide-list |
| 3. Harden print stylesheet | ✅ | Page breaks, field/label preservation, hidden chrome. Header repetition documented as known limitation per spec's fallback language |
| 4. `deterministicStringify` | ✅ | Pure function, key-sort + NFC + compact separators |
| 5. State-checksum function | ✅ | `computeStateChecksum` via `crypto.subtle.digest` |
| 6. Rendered footer | ⚠️ | See Issue 1 below |
| 7. Print / Save as PDF button | ✅ | Beside Save, calls `window.print()`, no state mutation |
| 8. Unit tests | ✅ | Comprehensive: key order, NFC, error cases, known fixtures |
| 9. Playwright structural | ✅ | Button states, keyboard, footer visibility, no-mutation |
| 10. Playwright green | ✅ | 67 passed |

### deterministicStringify vs. Python contract

The Python target is `json.dumps(d, sort_keys=True, separators=(',', ':'), ensure_ascii=False)`.

| Contract rule | JS implementation | Match? |
|---|---|---|
| Keys sorted ASCII-ascending | `Object.keys(value).sort()` | ✅ (BMP); see Issue 2 for astral |
| No insignificant whitespace | `JSON.stringify(…)` with no spacer arg → compact | ✅ |
| No Infinity/NaN | Throws `TypeError` | ✅ |
| Strings NFC-normalized | `.normalize("NFC")` on values and keys | ✅ |
| `null` preserved | `return null` | ✅ |
| `undefined` → error | Top-level throws; object-value drops; array-element → null | Pragmatically safe; see Issue 3 |

The `checksumKnownFixtures` test pins `sha256('{}')` and `sha256('{"a":1,"b":2}')` to exact hex values. I independently verified both against `echo -n '{}' | sha256sum` and `echo -n '{"a":1,"b":2}' | sha256sum` — they match. The cross-tool contract holds for all realistic inputs.

### Metadata-mutation rule

`handlePrintClick` reads `state.formData`, never writes. `handleBeforePrint` only touches DOM. The `printDoesNotMutateState` test enforces this with a before/after checksum comparison. **Honored. ✅**

### Test coverage assessment

Strong. The test suite covers:
- Determinism (key order, nested, arrays, NFC, undefined handling, error rejection)
- Checksum (format, order-independence, uniqueness, known fixtures)
- Structural (button disabled/enabled, footer markup, screen-hidden, print-visible, keyboard, no-mutation)

No significant gaps for the session 1 contract.

### Self-disclosure assessment

| # | Disclosure | Assessment |
|---|---|---|
| 1 | Section-header repetition deferred | Acceptable — spec's fallback language ("otherwise document the known limitation") covers this |
| 2 | Footer fixed-position Chromium-only | Acceptable — tests target Chromium per config |
| 3 | Cascade fix with `!important` | Correct fix; see Issue 4 |
| 4 | `!important` without inline comments | Valid flag; see Issue 4 |
| 5 | Full hex vs abbreviated | Correct — full digest needed for archival verification |
| 6 | Session 2 scope not touched | Correct |
| 7 | Hashes `state.formData` | Matches §5f "in-memory form state" ✅ |

---

## ISSUES_FOUND

1. **Major** — `renderer/index.html` footer markup (~line 1294) and `refreshPrintFooter` (~line 3880 in new code)
   §5f explicitly requires "The form's `formTitle` and `submittedBy` (if set)" in the printed footer. The implementation renders only `formTitle`; `submittedBy` is entirely absent from the footer HTML and the `refreshPrintFooter` logic.
   **Fix:** Add a `<span id="print-footer-submitted-by">` slot to the footer markup. In `refreshPrintFooter`, read `formData.submittedBy`; when non-empty, set its `textContent` (e.g., `" — submitted by <name>"`); when empty, leave the span blank. Add a Playwright assertion that the slot populates when the loaded sample has a `submittedBy` value.

2. **Minor** — `canonicalizeForStringify`, key sort
   `Array.prototype.sort()` uses UTF-16 code-unit order; Python `sort()` uses Unicode code-point order. These diverge for supplementary-plane characters (U+10000+). Extremely unlikely in form data, but the determinism contract in `pdf-archival-upgrade.md` should note the BMP-only guarantee or the Python CLI should replicate UTF-16 sort order.
   **Fix:** Add a one-line note to the determinism contract: "Key sort is by UTF-16 code-unit order (JavaScript default); the Python CLI must match this if any keys contain characters above U+FFFF."

3. **Minor** — `canonicalizeForStringify`, undefined handling vs. contract text
   The design stub says "`undefined` cannot appear in JSON and is treated as a serialization error." The implementation only throws for top-level undefined; nested-object undefined is silently dropped, and array-element undefined becomes `null` (matching `JSON.stringify` semantics). This is safe for real form data (JSON parse never produces undefined) but the contract text should be aligned with the actual behavior.
   **Fix:** Update the contract paragraph in `pdf-archival-upgrade.md` to: "`undefined` at the root is a serialization error; at object-value position it is omitted (per JSON.stringify); at array-element position it becomes `null`."

4. **Minor** — `renderer/index.html`, `@media print` block, `.print-footer` rule
   Two `!important` declarations exist (the hide-list's `display: none !important` and the footer's `display: block !important`) without the inline comment that `project-guidance.md` CSS conventions require. Self-disclosed.
   **Fix:** Add a brief CSS comment above each: `/* !important: override base display:none which follows this @media block in source order */` (or similar). Alternatively, move `.print-footer { display: none }` before the `@media print` block to eliminate the need for `!important` on the footer rule entirely.

---

# Verification Round 2

# Verification Round 2

## Re-assessment of each fix

### Issue 1 (Major): Missing `submittedBy` in footer

| Check | Result |
|-------|--------|
| `#print-footer-submitted-by-group` wrapper with `hidden` attr in markup | ✅ Present |
| `#print-footer-submitted-by` text slot in markup | ✅ Present |
| `refreshPrintFooter` reads `formData.submittedBy`, trims, toggles `hidden` | ✅ Correct |
| Empty → group hidden, text cleared | ✅ Implemented |
| Non-empty → group shown, textContent set | ✅ Implemented |
| `submittedByHiddenWhenEmpty` test asserts `hidden` attr present + text empty | ✅ Correct |
| `submittedByShownWhenSet` test fills input, clicks print, asserts group unhidden + text match | ✅ Correct |
| CSS `.print-footer-submitted-by-group[hidden] { display: none }` ensures hiding | ✅ Present |

**Resolved. ✅**

### Issue 2 (Minor): BMP-only sort guarantee

Rule 1 now explicitly states that the renderer uses UTF-16 code-unit order, explains the divergence for U+10000+ characters, and directs the CLI to replicate JavaScript's order or reject astral-plane keys. Accurate and complete.

**Resolved. ✅**

### Issue 3 (Minor): `undefined`-handling contract text

Rule 5 now describes all three positions: top-level (error), object-value (omitted), array-element (`null`). Notes Python's lack of `undefined`. Matches the implementation exactly.

**Resolved. ✅**

### Issue 4 (Minor): `!important` on `.print-footer`

Base rule `.print-footer { display: none }` now precedes `@media print`, with a comment documenting the source-order requirement. The in-print rule uses `display: block` without `!important`. The pre-existing chrome-hide `!important` (on the `.topbar, .nav-aside, …` hide-list) is unchanged — it predates this session and the session only appended selectors to the existing rule, not introducing a new `!important` declaration.

**Resolved. ✅**

## New defect scan

| Potential concern | Assessment |
|---|---|
| `padding-bottom: 96px` on `body` in print to accommodate fixed footer | Reasonable; matches fixed-footer height |
| `void refreshPrintFooter()` discards the promise on load/save | Correct; errors are caught internally and logged |
| `handleBeforePrint` only refreshes timestamp synchronously, not checksum | Documented design choice; checksum is current from most recent load/save/print-click |
| `hidden` attribute toggling interacts correctly with print media | Yes; the `[hidden]` selector is not media-scoped, applies everywhere |
| Test `getAttribute('hidden')` returns `""` when present, `null` when absent; assertions use `not.toBeNull()` / `toBeNull()` | Correct |
| 69 tests passing, 0 failures | Confirmed |

No new defects introduced.

---

## **VERIFIED**

All four round-1 issues are resolved. The implementation matches the §5f contract: the footer carries `formTitle`, `submittedBy` (when set), the deterministic SHA-256 checksum, and the rendering timestamp. The determinism contract text is aligned with the actual `deterministicStringify` behavior. The CSS `!important` concern is eliminated for the footer rule. No regressions.
