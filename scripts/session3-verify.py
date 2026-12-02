"""Session 3 verification driver — controls-and-branding-polish."""

import importlib.util
import json
import os
import subprocess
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

    spec_md = Path("docs/session-sets/controls-and-branding-polish/spec.md").read_text(
        encoding="utf-8"
    )

    # Extract Session 3 plan + Maintenance Rules from spec.md.
    session3_anchor = "### Session 3 of 3: Contrast warnings + manual-review checkpoint + set close"
    s3_start = spec_md.index(session3_anchor)
    maintenance_anchor = "## Maintenance Rules For This Session Set"
    s3_end = spec_md.index(maintenance_anchor)
    session3_excerpt = spec_md[s3_start:s3_end]

    # rework-proposal §5e extract for context.
    proposal_text = Path("docs/planning/rework-proposal.md").read_text(encoding="utf-8")
    p_start = proposal_text.index("### 5e. Branding (already strong)")
    p_end = proposal_text.index("### 5f.", p_start)
    proposal_5e = proposal_text[p_start:p_end]

    # Files touched / created this session.
    renderer_diff = subprocess.run(
        ["git", "diff", "--", "renderer/index.html"],
        capture_output=True, text=True, check=True,
    ).stdout
    tests_diff = subprocess.run(
        ["git", "diff", "--", "tests/controls-and-branding-polish.spec.js"],
        capture_output=True, text=True, check=True,
    ).stdout

    sample_path = Path("renderer/samples/contrast-failing.form.json")
    # Pre-validate the new sample JSON per the Verifier Truncation convention.
    json.loads(sample_path.read_text(encoding="utf-8"))
    sample_text = sample_path.read_text(encoding="utf-8")

    prompt = f"""You are verifying Session 3 of the `controls-and-branding-polish`
session set. This is the LAST session of the set AND the last session of
the seven-set rework sequence. Manual-review checkpoint, change-log, and
the Step 9 reorganization review run after you return your verdict.

# Spec excerpt — Session 3 plan

{session3_excerpt}

# rework-proposal §5e (canonical source)

{proposal_5e}

# Files created or modified this session

## renderer/index.html — diff

```diff
{renderer_diff}
```

## tests/controls-and-branding-polish.spec.js — diff

```diff
{tests_diff}
```

## renderer/samples/contrast-failing.form.json — NEW (json.load-validated)

```json
{sample_text}
```

## docs/session-sets/controls-and-branding-polish/session-state.json — diff

Bumped `currentSession` from 2 to 3. `completedSessions` will be set to
[1, 2, 3] and `status`/`lifecycleState`/`completedAt` to "complete" /
"complete" / current UTC timestamp at the end of session 3 (in the same
commit as the change-log).

# Build & test result

`npx playwright test`: 134/134 passing (127 prior + 7 new contrast tests).
The seven new tests cover normalizeHexColor, relativeLuminance,
contrastRatio, collectContrastWarnings, the deliberately-failing sample's
validation-summary warning treatment, the prefill panel's Brand contrast
group, and the panel-click-scroll behavior.

# Out of scope for this session (intentionally)

- Manual-review checkpoint (item 9 in the plan) runs interactively with
  the human after verification.
- change-log.md generation runs after the manual checkpoint passes; it
  ships in the same commit as session 3's other work.
- The Step 9 reorganization review runs after the Step 8 notify, per the
  workflow.

# Verification ask

Please verify each of the following and return one of VERIFIED or
ISSUES_FOUND for each, plus an Overall verdict:

1. **Hex normalization is correct and rejects non-hex input.**
   `normalizeHexColor` handles #abc, #abcd (alpha stripped), #abcdef,
   #abcdefff, case-insensitive, whitespace, and returns null for rgba(),
   color names, empty strings, non-strings, and 5/7-char inputs.

2. **`relativeLuminance` matches WCAG 2.1 anchors.** Returns 0 for black,
   ~1 for white, ~0.21 for mid-grey #808080, null for invalid inputs.

3. **`contrastRatio` matches WCAG 2.1 anchors.** Returns ~21 for
   black/white (symmetric), ~1 for identical colors, ~4.00 for red on
   white, null for any invalid input.

4. **`CONTRAST_PAIRS` matches the spec.** Four pairs: primary/onSurface/
   secondary/danger all on surface, threshold 4.5 each. The spec text
   "3:1 large / 4.5:1 normal" is reported as a single 4.5 threshold
   with an inline comment explaining the choice — flag this if it is a
   spec violation.

5. **`collectContrastWarnings` skips when either side is absent.**
   No warnings for missing branding, missing colors, or non-hex inputs
   (e.g., the renderer's default semi-transparent `--secondary`).

6. **Warning text matches the documented format.** Verbatim:
   `Brand <fg> on <bg> fails 4.5:1 contrast (measured X.YY:1).` —
   `4.5` literal, ratio rounded to two decimals.

7. **Warnings surface in the validation summary without blocking
   submit.** `canSubmit` is unchanged; the summary gains a new
   `has-warnings` class for the warnings-only case; the headline
   reads "Brand contrast: N non-blocking warning(s)." when nothing
   else is wrong, or appends a contrast clause to the existing
   detail when something else is.

8. **Warnings surface in the prefill issues panel as a "Brand
   contrast" group.** The group sits above section-scoped issues.
   Clicking a contrast issue scrolls to the validation summary
   (no DOM home of its own). The topbar badge and "fields need
   review" count exclude contrast warnings; when there are no
   field issues but warnings are present, the badge falls back to
   "N brand-contrast warning(s)".

9. **The deliberately-failing sample exercises all four pairs.**
   contrast-failing.form.json deliberately fails all four pairs
   (verified by my numerical sanity check; the test asserts
   `toHaveLength(4)`).

10. **Existing samples still load with zero regression.** The full
    Playwright suite (134 tests) is green. The previously-shipped
    branded-footer-favicon.form.json will now emit warnings (its
    primary/secondary/danger pairs against the dark-navy surface
    do fail 4.5:1); is that an acceptable consequence of the session's
    own behavior, or a regression worth flagging?

Return a clear pass/fail per item and an Overall verdict.
"""

    result = ar.route(
        content=prompt,
        task_type="session-verification",
        complexity_hint=70,
        session_set=str(SESSION_SET),
        session_number=3,
    )
    log.save_session_review(session_number=3, review_text=result.content, round_number=1)
    print("=" * 72)
    print(f"Model: {result.model_name}")
    print(f"Cost: ${result.cost_usd:.6f}")
    print(f"Input tokens: {result.input_tokens}")
    print(f"Output tokens: {result.output_tokens}")
    print("=" * 72)
    print(result.content)


if __name__ == "__main__":
    main()
