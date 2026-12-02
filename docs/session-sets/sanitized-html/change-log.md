# sanitized-html — Change Log

> **Status:** Complete
> **Sessions:** 2
> **Completed:** 2026-05-19

## Summary

This set shipped AI-authored question presentation surfaces, specifically a `questionHtml` per-field property and a new `html-block` field type. Both are mandatorily sanitized by an inlined DOMPurify instance, pinned to SHA-256 10d5177ae761d2095c7f5225e46803471a46e52a51b238299722791490911eb4, and injected via `RETURN_DOM_FRAGMENT` with `appendChild` to mitigate mutation-XSS. The feature allows AI engines to enrich form questions with structured HTML content safely, significantly enhancing user experience without compromising security.

## Session 1 — SHA pin + DOMPurify inlining + sanitizer plumbing

*   Pinned DOMPurify 3.4.5 to SHA-256 `10d5177ae761d2095c7f5225e46803471a46e52a51b238299722791490911eb4` in `scripts/update-dompurify.{ps1,sh}`.
*   Ran update scripts to inline DOMPurify 3.4.5 into `renderer/index.html` between `<!-- BEGIN DOMPurify -->` and `<!-- END DOMPurify -->` sentinels.
*   Implemented `sanitizeAndAppend(targetEl, htmlString)` helper, utilizing `DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true })` and `appendChild`, returning the `removed` array.
*   Defined `SANITIZER_ALLOWED` constant for the allowlist (23 tags, 6 attributes) and implemented a dev-time sanitization removal log, gated on `?dev=1` URL parameter.
*   Updated `README.md` contributor section with DOMPurify version and SHA, and added unit + Playwright structural tests for allowlist and mutation-XSS vectors.

## Session 2 — questionHtml + html-block + schema doc + manual review + set close

*   Extended `schemas/form-schema.json` with optional `questionHtml` (string) on `baseField` and a new `html-block` field type `$def` requiring `questionHtml` and forbidding `value`.
*   Implemented renderer paths for `questionHtml` (suppressing `fieldLabel`/`helpText`, using `div.field-label.field-question-html` with `sanitizeAndAppend`, `aria-label` fallback to `fieldLabel`) and `html-block` (display-only `div.html-block` populated via `sanitizeAndAppend`), unifying skip lists for display-only fields with `isDisplayOnlyField`.
*   Updated `schemas/README.md` with a new AI-authored question presentation section, including the verbatim security model sentence: "The renderer trusts the schema author, not the schema-provided HTML."
*   Added benign (`ai-question-html.form.json`) and malicious (`xss-regression.form.json`) sample fixtures, with Playwright structural assertions to verify correct rendering and neutralization of dangerous payloads.
*   Conducted mandatory manual review checkpoint, confirming benign rendering, malicious payload stripping, dev log output, accessible name fallback to `fieldLabel`, and `html-block` exclusion from validation/pre-fill summaries, recording a human "GO".

## Verification

Both sessions were VERIFIED on round 1 via cross-provider session-verification routed to opus. No issues were found. The Playwright test suite was green at the end of both sessions.

## Out of scope (deferred)

The `richtext` field type and repeating-section `min`/`max` + branding additions ship in set 7 per `rework-proposal.md` §6.
