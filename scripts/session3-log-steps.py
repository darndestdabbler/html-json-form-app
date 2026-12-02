"""Append Session 3 step entries to activity-log.json so far."""

import importlib.util
import sys
from pathlib import Path


def load_ai_router():
    spec = importlib.util.spec_from_file_location(
        "ai_router",
        "ai-router/__init__.py",
        submodule_search_locations=["ai-router"],
    )
    mod = importlib.util.module_from_spec(spec)
    sys.modules["ai_router"] = mod
    spec.loader.exec_module(mod)
    return mod


def main():
    ar = load_ai_router()
    SESSION_SET = Path("docs/session-sets/controls-and-branding-polish")
    log = ar.SessionLog(SESSION_SET)

    steps = [
        ("session-3/proposal-reread",
         "Re-read rework-proposal.md §5e. No deviation from session 1-2: brand-color contrast warnings expected to surface in the validation summary on load, non-blocking, per-pair specific text. Spec text '3:1 large / 4.5:1 normal' resolved as a single uniform 4.5:1 threshold (documented inline in CONTRAST_PAIRS comment); disclosed in verification prompt.",
         []),
        ("session-3/luminance-and-ratio",
         "Implemented pure helpers in the testable layer: normalizeHexColor (accepts #abc/#abcd/#abcdef/#abcdefff with whitespace; rejects rgba(), color names, 5/7-char strings; returns lowercase #rrggbb or null), relativeLuminance (sRGB-linear WCAG 2.1 formula, returns 0..1 or null), contrastRatio (returns 1..21 or null). All hex normalization centralized in normalizeHexColor.",
         []),
        ("session-3/contrast-warnings",
         "Added CONTRAST_PAIRS (primary, onSurface, secondary, danger — each on surface, threshold 4.5) and pure collectContrastWarnings(branding) that skips pairs whose schema input is absent or non-hex. state.contrastWarnings populated from applyBranding; participates in validation summary (new has-warnings class + headline/detail clauses) and prefill issues panel as a top-level 'Brand contrast' group. canSubmit logic unchanged — warnings are deliberately non-blocking. Topbar badge falls back to a brand-contrast-only label when no field issues exist.",
         []),
        ("session-3/unit-tests",
         "Added 4 strict-unit tests via window.__controlsAndBrandingPolish: normalizeHexColor (12 input variants), relativeLuminance (WCAG anchors black/white/mid-grey/invalid), contrastRatio (black-on-white symmetry, identical=1, red-on-white≈4, invalid=null), collectContrastWarnings (null/missing/passes/failsAll/mixed/non-hex-skipped).",
         []),
        ("session-3/playwright-structural",
         "Added 3 structural tests against the deliberately-failing sample: validation summary shows has-warnings + 'Brand contrast: 4 non-blocking warnings.' headline + save/submit stay enabled; prefill panel includes a 'Brand contrast' group with 4 items matching the documented message format and a brand-contrast badge label; clicking a contrast button scrolls the validation summary into view (poll, since smooth scroll is async).",
         []),
        ("session-3/sample-form",
         "Created renderer/samples/contrast-failing.form.json with all four audited pairs deliberately failing 4.5:1 (mid-grey primary/secondary/onSurface and a muted red danger on a slightly-different mid-grey surface). Pre-validated via json.load per the Verifier Truncation convention before packaging the verification prompt.",
         []),
        ("session-3/playwright",
         "Ran npx playwright test — 134/134 passing (127 prior + 7 new contrast tests). Two test-side fixes during iteration: 'mixed palette' onSurface changed from #ffffff to #000000 (white on mid-grey only reaches 2.85:1, not a real pass); scroll assertion changed from synchronous rect read to waitForFunction polling because smooth scroll is async.",
         []),
        ("session-3/json-prevalidate",
         "Pre-validated renderer/samples/contrast-failing.form.json via json.load before sending to the verifier, per the Verifier Truncation convention in project-guidance.md.",
         []),
    ]

    for i, (step_key, description, calls) in enumerate(steps, start=1):
        log.log_step(
            session_number=3,
            step_number=i,
            step_key=step_key,
            description=description,
            status="complete",
            api_calls=calls,
        )
    print(f"Logged {len(steps)} Session 3 steps.")


if __name__ == "__main__":
    main()
