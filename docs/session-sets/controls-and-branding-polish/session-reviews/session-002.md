# Verification Round 1

1.  **Schema additions are additive and well-shaped.**
    VERIFIED. `schemas/form-schema.json` adds `colors.secondary` and `colors.danger` to the existing `colors` properties (diff L293-300). It adds top-level `footer` and `favicon` properties (diff L48-56). The `$defs/footer` definition correctly uses `anyOf` to require at least one of `text` or `html` (diff L323-326). All parent objects have `additionalProperties: false`, and no existing fields were removed or renamed.

2.  **CSS custom properties.**
    VERIFIED. `renderer/index.html` defines `--secondary`, `--secondary-strong`, and `--danger` in the `:root` block (diff L20-22). The default values (`rgba(0, 0, 0, 0.16)`, `rgba(0, 0, 0, 0.32)`, `#b91c1c`) match the previous hard-coded values they replace, ensuring visual consistency for un-branded forms (apart from the disclosed required-badge deviation).

3.  **Color overrides applied correctly.**
    VERIFIED. `renderer/index.html` function `applyBranding` correctly sets `--secondary` and `--secondary-strong` from `resolved.secondary` (diff L4992-4998) and `--danger` from `resolved.danger` (diff L5000-5004). The `else` blocks correctly call `removeProperty` to ensure a subsequent form load without these fields reverts to the CSS defaults.

4.  **Footer rendering follows the html-preferred / text-fallback rule.**
    VERIFIED. The logic is correctly implemented in `resolveFooterDisplay` and `applyBrandingFooter` (`renderer/index.html`, diff L4938-4956 and L5034-5053). The `html` property is preferred, uses the shared `sanitizeAndAppend` helper, and sets `text` as an `aria-label`. The `text`-only path correctly appends a text node. The footer element is hidden if neither is provided. The markup (`renderer/index.html`, diff L1607) is `<footer role="contentinfo">`.

5.  **Favicon injection follows the replace-not-append rule.**
    VERIFIED. `renderer/index.html` function `applyFaviconToHead` (diff L4958-4976) explicitly finds and removes any existing `link[rel="icon"]` *before* adding a new one. The new test `switching to a sample without branding extensions clears favicon + footer` (`tests/controls-and-branding-polish.spec.js`) confirms this behavior.

6.  **Pure-helper testability.**
    VERIFIED. `renderer/index.html` (diff L5342-5346) exposes `resolveBrandingColors`, `resolveFooterDisplay`, and `applyFaviconToHead` on `window.__controlsAndBrandingPolish`. `tests/controls-and-branding-polish.spec.js` includes a new "strict unit" test suite (diff L274-423) that exercises these helpers directly via `page.evaluate`, confirming their testability in isolation from the DOM.

7.  **Existing samples still load with zero visual change.**
    VERIFIED. The disclosed deviation (`.required-badge` color change) is a direct consequence of implementing the spec's requirement that `colors.danger` drives required-field markers. As the new default for `--danger` is the same red previously used for all other error states, this aligns the asterisk's color with all other danger-related UI, fulfilling the spec's intent. All other visuals are preserved by the new CSS custom property defaults. The passing test suite confirms no regressions.

8.  **schemas/README.md captures the additions.**
    VERIFIED. `schemas/README.md` is updated with rows for `footer` and `favicon` in the top-level property table (diff L23-24), rows for `colors.secondary` and `colors.danger` in the branding table (diff L235-236), and new subsections for "Brand-color contrast," "Footer," and "Favicon" (diff L238-261) that accurately describe the new features and expectations.

Overall verdict: VERIFIED
