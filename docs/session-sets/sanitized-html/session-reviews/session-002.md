# Verification Round 1

VERIFIED

All five focus areas check out:

1. **`html-block` display-only consistency** — `isDisplayOnlyField` gates it out of `normalizeFieldValue`, `normalizeRepeatingRow`, `createEmptyRow`, `validateField`, the pre-fill issues panel loop, `getFirstInteractiveFieldId`, and `isRepeatingRowFilled`. The rendering path returns early before any value ref or input control is created. The schema's `additionalProperties: false` structurally forbids `value`, `defaultValue`, `validation`, `options`, `placeholder`, `helpText`, etc.

2. **Accessible name = `fieldLabel`** — `aria-label` is set on `bundle.focusElement` with `field.fieldLabel || field.fieldId || "Field"`. The `<label>` element (`bundle.label`) is correctly suppressed by the `else if` branch. Using a `<div>` host instead of `<label>` is defensible here because the rich HTML content (tables, links) would create confusing click-to-focus behavior inside a `<label for>`. Test confirms `aria-label` resolution on the dropdown.

3. **Schema shape** — `questionHtml` added as optional `string` / `minLength: 1` in the shared field properties (flows to all typed field variants). `htmlBlockField` is self-contained with its own `questionHtml` (required), `additionalProperties: false`, and the correct `const: "html-block"` discriminator. Added to the `field` `oneOf`. Both fixtures validated via `Draft202012Validator`.

4. **Malicious fixture coverage** — All four §5a threat classes exercised: `<script>` tag, event-handler attributes (`onerror`, `onclick`), `javascript:` URI in `href`, and mutation-XSS via `<noscript>` template-parsing trick. Tests assert absence of each and confirm `window.__xssRegressionPwned` is never set.

5. **Subtler issues** — `helpText` correctly suppressed via `!hasQuestionHtml && field.helpText` guard; `field-label` class present on `questionHost` (inherits layout/spacing); checkbox inline label text cleared to prevent double-labeling; CSS for `.field-question-html` resets `font-weight: 400` and `letter-spacing: normal` to override `.field-label` styling; benign fixture's valid `https:` link survives sanitization (tested); `README.md` carries the verbatim security-model sentence; allowlist baseline matches §5a.
