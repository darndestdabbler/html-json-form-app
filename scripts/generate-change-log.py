"""Generate docs/session-sets/sanitized-html/change-log.md.

Last session of the set, so the change-log lands with this commit per
workflow Step 8. Uses task_type='summarization' max_tier=1 per the
Workflow Expectations convention.
"""
import importlib.util
import sys
from pathlib import Path


REPO_ROOT = Path(__file__).resolve().parent.parent
SESSION_SET = REPO_ROOT / "docs" / "session-sets" / "sanitized-html"
SESSION_NUMBER = 2


def load_ai_router():
    spec = importlib.util.spec_from_file_location(
        "ai_router",
        str(REPO_ROOT / "ai-router" / "__init__.py"),
        submodule_search_locations=[str(REPO_ROOT / "ai-router")],
    )
    mod = importlib.util.module_from_spec(spec)
    sys.modules["ai_router"] = mod
    spec.loader.exec_module(mod)
    return mod


def main() -> int:
    ar = load_ai_router()

    spec_md = (SESSION_SET / "spec.md").read_text(encoding="utf-8")
    activity_log = (SESSION_SET / "activity-log.json").read_text(encoding="utf-8")

    prompt = f"""Write the change-log.md for the `sanitized-html` session set in the
`html-json-form-app` repo. Two sessions. Set is now complete.

Output markdown only. Structure:

```
# sanitized-html — Change Log

> **Status:** Complete
> **Sessions:** 2
> **Completed:** 2026-05-19

## Summary

One paragraph (3–5 sentences) describing what the set shipped and why
it matters: AI-authored question presentation (questionHtml per-field
property + html-block field type) with mandatory DOMPurify sanitization
(RETURN_DOM_FRAGMENT + appendChild), SHA-pinned and inlined per the
maintenance scripts.

## Session 1 — SHA pin + DOMPurify inlining + sanitizer plumbing

3–5 bullets covering: SHA pin, scripts run, sanitizeAndAppend helper,
SANITIZER_ALLOWED constant, dev-time removal log gated on ?dev=1,
README contributor section update, unit + structural tests.

## Session 2 — questionHtml + html-block + schema doc + manual review + set close

3–5 bullets covering: schema additions (questionHtml on baseField,
htmlBlockField $def, field oneOf entry), renderer paths
(questionHtml host with field-label class + aria-label fallback,
html-block display-only branch, isDisplayOnlyField unifies skip
lists across validation / pre-fill / repeating), schemas/README.md
section with the verbatim security-model sentence, benign +
malicious sample fixtures, Playwright structural assertions, manual
review checkpoint (go).

## Verification

State that both sessions were VERIFIED on round 1 via cross-provider
session-verification routed to opus. No issues found. Playwright
green at end of both sessions.

## Out of scope (deferred)

State that the richtext field type and repeating-section min/max
+ branding additions ship in set 7 per rework-proposal.md §6.
```

Do NOT include any explanation around the markdown — just the markdown.

## Spec excerpt (for accurate phrasing)

```
{spec_md}
```

## Activity log (for accurate session detail)

```
{activity_log}
```
"""

    result = ar.route(
        content=prompt,
        task_type="summarization",
        max_tier=1,
        session_set=str(SESSION_SET),
        session_number=SESSION_NUMBER,
    )

    out_path = SESSION_SET / "change-log.md"
    out_path.write_text(result.content.strip() + "\n", encoding="utf-8")

    print(f"Wrote {out_path}")
    print(f"Model: {result.model_name}")
    print(f"Cost: ${result.cost_usd:.4f}")
    print(f"Tokens: in={result.input_tokens} out={result.output_tokens}")

    log = ar.SessionLog(SESSION_SET)
    log.log_step(
        session_number=SESSION_NUMBER,
        step_number=13,
        step_key="session-2/change-log",
        description=("Generated change-log.md via route(task_type='summarization', max_tier=1) "
                     "per the Workflow Expectations convention. Set marked complete in the log."),
        status="complete",
        api_calls=[{
            "model": result.model_name,
            "taskType": "summarization",
            "inputTokens": result.input_tokens,
            "outputTokens": result.output_tokens,
            "costUsd": result.cost_usd,
        }],
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
