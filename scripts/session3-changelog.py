"""Generate change-log.md for controls-and-branding-polish via the router."""

import importlib.util
import json
import sys
from pathlib import Path


def load_ai_router():
    spec = importlib.util.spec_from_file_location(
        "ai_router", "ai-router/__init__.py",
        submodule_search_locations=["ai-router"],
    )
    mod = importlib.util.module_from_spec(spec)
    sys.modules["ai_router"] = mod
    spec.loader.exec_module(mod)
    return mod


def main():
    ar = load_ai_router()
    SESSION_SET = Path("docs/session-sets/controls-and-branding-polish")

    activity_log = json.loads((SESSION_SET / "activity-log.json").read_text(encoding="utf-8"))
    summary_lines = []
    for entry in activity_log["entries"]:
        summary_lines.append(
            f"Session {entry['sessionNumber']} step {entry['stepNumber']} "
            f"({entry['stepKey']}): {entry['description']}"
        )
    activity_summary = "\n".join(summary_lines)

    prior_change_logs = [
        "docs/session-sets/set-scaffolding/change-log.md",
        "docs/session-sets/repo-rework/change-log.md",
        "docs/session-sets/batch-validation/change-log.md",
        "docs/session-sets/a11y-hardening/change-log.md",
        "docs/session-sets/print-and-archive/change-log.md",
        "docs/session-sets/access-code-gate/change-log.md",
        "docs/session-sets/sanitized-html/change-log.md",
    ]

    prompt = f"""Write a markdown change log for the `controls-and-branding-polish`
session set. This is the LAST set of a seven-set rework sequence
(set-scaffolding -> repo-rework -> batch-validation -> a11y-hardening ->
print-and-archive -> access-code-gate -> sanitized-html -> THIS set), so
the change log closes the sequence and should reference the prior six
change-logs by path.

Follow the structure of the example below exactly. Do NOT invent details
that aren't in the activity log. Keep the prose tight and factual.

## Example structure (match this layout)

```markdown
# controls-and-branding-polish — Change Log

> **Status:** Complete
> **Sessions:** 3
> **Completed:** 2026-05-20
> **Sequence close:** This set closes the seven-set rework sequence from
> `docs/planning/rework-proposal.md` v2.

## Summary

<2-3 sentences describing what this set delivered in plain language: the
`richtext` field type, the repeating-section min/max enforcement, the
branding extensions (`colors.secondary`, `colors.danger`, `footer`,
`favicon`), and the WCAG 2.1 AA brand-color contrast warnings surfaced in
the validation summary and prefill issues panel.>

## Session 1 — `richtext` field type + repeating-section min/max

* <bullet per Session 1 step, based on activity log entries>

## Session 2 — Branding extensions: colors, footer, favicon

* <bullet per Session 2 step>

## Session 3 — Contrast warnings + manual-review checkpoint + set close

* <bullet per Session 3 step>

## Verification

<2-3 sentences summarizing the cross-provider verification results across
all three sessions. Note that session 1 used opus, sessions 2 and 3 used
gemini-pro. All sessions returned VERIFIED on round 1.>

## Manual review

<1-2 sentences on the mandatory manual-review checkpoint conducted at the
end of session 3. Mention the defect flagged by the human (branding
footer was visually narrower than the section cards) and the fix
(footer element moved inside <main class="content-area">, outer margin
removed). Record the final human go.>

## Sequence close

This is the terminal artifact of the seven-set rework sequence. The
prior six change-logs are:

- [set-scaffolding](../set-scaffolding/change-log.md)
- [repo-rework](../repo-rework/change-log.md)
- [batch-validation](../batch-validation/change-log.md)
- [a11y-hardening](../a11y-hardening/change-log.md)
- [print-and-archive](../print-and-archive/change-log.md)
- [access-code-gate](../access-code-gate/change-log.md)
- [sanitized-html](../sanitized-html/change-log.md)

<1-2 sentences describing the cumulative state of the renderer now that
the rework is complete.>
```

## Activity log (source of truth — base every bullet on these entries)

{activity_summary}

Output the change-log markdown only — no preamble, no commentary.
"""

    result = ar.route(
        content=prompt,
        task_type="summarization",
        max_tier=1,
        session_set=str(SESSION_SET),
        session_number=3,
    )
    change_log_path = SESSION_SET / "change-log.md"
    change_log_path.write_text(result.content, encoding="utf-8")
    print(f"Model: {result.model_name}")
    print(f"Cost: ${result.cost_usd:.6f}")
    print(f"Input tokens: {result.input_tokens}, Output tokens: {result.output_tokens}")
    print(f"Wrote: {change_log_path}")
    print("---")
    print(result.content)


if __name__ == "__main__":
    main()
