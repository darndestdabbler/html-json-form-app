VERIFIED

All eight verification criteria pass.

**Detailed reasoning per criterion:**

1. **`serializeRichtext`** — DOM walk correctly handles: text nodes via `escapeHtml`, `<br>` as self-closing before the set check, allowed tags wrapped with open/close, `<b>`→`<strong>`, `<i>`→`<em>`, `<div>`→`<p>` (non-empty only), and unknown wrappers stripped with inner content preserved. Root-level iteration over `childNodes` correctly excludes the contenteditable wrapper itself.

2. **`extractPlainText`** — Non-string/empty input returns `""`. `DOMParser` route decodes entities naturally, replaces `<br>` with space text nodes before extracting `textContent`, then collapses whitespace. Fallback regex path is sound for environments without `DOMParser`.

3. **`validateRepeatingBounds`** — Null/non-repeating returns `null`. `minRows` defaults to 0 via `Number.isFinite` guard + `Math.max(…, 0)`. `maxRows` defaults to `null` (unbounded). Boundary conditions: `count < min` → error, `count == min` → null, `count == max` → null, `count > max` → error. All five test scenarios confirm.

4. **Sanitizer round-trip** — `RICHTEXT_ALLOWED_TAGS` (`p, br, ul, ol, li, strong, em`) is a strict subset of the DOMPurify allowlist, so `serializeRichtext` output passes through `sanitizeAndAppend` unchanged. Test `serializeRichtext output round-trips through sanitizeAndAppend` explicitly asserts `output === input`.

5. **Validators** — `required` routes through `isValueEmpty` → `isRichtextEmpty` → `extractPlainText`, so `<p></p>` is correctly empty. `maxLength`/`minLength` use `lengthSubject = extractPlainText(value)` for richtext, `value` for everything else — no regression for non-richtext fields. `pattern` also uses `lengthSubject`, which is unspecified but semantically correct (form authors pattern-match visible text, not markup).

6. **Repeating bounds** — Inline `<p class="repeat-bounds-error" role="status">` is rendered per section with `hidden=true`, toggled by `revalidateRepeatingBounds()` (called at the tail of `revalidateAllFields()`). Tooltips and `aria-disabled`/`aria-describedby` are set on disabled Add/Remove buttons. `state.repeatingErrors.size` is added to the summary error count. Pre-fill panel includes repeating errors via the `ensureGroup` + loop, with `label: "Row count"` under the section heading. `focusPrefillIssue` handles null-entry issues by scrolling to the inline error element.

7. **Accessibility** — `role="textbox"` + `aria-multiline="true"` on contenteditable. `aria-readonly="true"` when read-only. `aria-invalid` is set by the existing `updateFieldErrorDisplay` path (`.richtext-editor[aria-invalid="true"]` CSS confirms the expectation). Disabled buttons carry `aria-disabled="true"` + `aria-describedby` pointing to the error element ID. Inline error uses `role="status"` for live-region announcement.

8. **Backward compatibility** — New `richtextField` in schema `oneOf` is additive. `state.repeatingErrors` initializes empty; `repeatingErrors.size` is 0 for forms without violations. `revalidateRepeatingBounds` no-ops when no repeating sections exist. `lengthSubject` equals `value` for all non-richtext types. `isValueEmpty` falls through to existing logic for non-richtext types. `KNOWN_TYPES` addition is additive. `ensureGroup` refactor in pre-fill builder produces identical grouping logic. 119/119 tests confirm no regressions.