"""Append session-2 step records to docs/session-sets/sanitized-html/activity-log.json.

Kept as a script because the activity-log.json schema is owned by the
external session-set explorer; using SessionLog.log_step keeps the
canonical writer in one place.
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
    log = ar.SessionLog(SESSION_SET)

    steps = [
        (1, "session-2/proposal-reread",
         "Re-read rework-proposal.md §5a; confirmed session 2 scope (questionHtml on baseField, html-block field type, schema doc with verbatim security sentence, mandatory manual-review checkpoint) matches the canonical text.",
         []),
        (2, "session-2/schema-question-html",
         "Added optional questionHtml (string, minLength 1) to baseField in schemas/form-schema.json so it flows to every typed field variant.",
         []),
        (3, "session-2/schema-html-block",
         "Added htmlBlockField $def (requires fieldId, fieldLabel, fieldType, questionHtml; additionalProperties false; const html-block) and wired it into the field oneOf.",
         []),
        (4, "session-2/render-question-html",
         "Implemented questionHtml rendering path in renderer/index.html: suppresses bundle.label and helpText, prepends a div.field-label.field-question-html host populated via sanitizeAndAppend, sets aria-label=fieldLabel on focusElement, and clears the inline text span on the single-checkbox wrapper to prevent double-labeling.",
         []),
        (5, "session-2/render-html-block",
         "Implemented html-block branch in renderField: returns a div.html-block host populated via sanitizeAndAppend, no input wired. isDisplayOnlyField helper unifies the skip lists for normalizeFieldValue, normalizeRepeatingRow, createRepeatingRowData, validateField, collectPrefillIssueGroups, getFirstInteractiveFieldId, and isRepeatingRowFilled. CSS host styles added for both .field-question-html and .html-block including table/code treatment.",
         []),
        (6, "session-2/schema-readme",
         "Updated schemas/README.md with the AI-authored question presentation section: verbatim security model sentence ('The renderer trusts the schema author, not the schema-provided HTML.'), questionHtml docs, html-block docs, allowlist baseline, and new sample-fixture pointers. html-block row added to the field-type quick reference.",
         []),
        (7, "session-2/samples",
         "Added renderer/samples/ai-question-html.form.json (benign: html-block + questionHtml on dropdown/currency/textarea, no questionHtml on a fallback field to exercise plain helpText) and renderer/samples/xss-regression.form.json (malicious: script tag, onerror, onclick, javascript: URI, noscript mutation-XSS payload, style attribute). Both validated against the schema via jsonschema Draft202012Validator.",
         []),
        (8, "session-2/playwright-structural",
         "Extended tests/sanitized-html.spec.js with three sample-driven tests: benign fixture renders questionHtml hosts and html-block correctly, malicious fixture is neutralized in DOM with surrounding text intact, html-block is absent from validation summary and pre-fill issues panel. Fixed an initial strict-mode locator failure by switching to per-attribute querySelectorAll for onclick attribute count.",
         []),
        (9, "session-2/playwright",
         "Full Playwright suite green: 109 tests passed across all specs (chromium).",
         []),
        (10, "session-2/json-prevalidate",
         "Pre-validated all JSON artifacts via json.load before constructing the verification prompt (both new fixtures, schemas/form-schema.json, activity-log.json, session-state.json) per the Verifier Truncation convention.",
         []),
        (11, "session-2/verification",
         "Cross-provider session-verification routed to opus; VERIFIED on round 1; no issues found. Review saved to session-reviews/session-002.md.",
         [{
             "model": "opus",
             "taskType": "session-verification",
             "inputTokens": 13089,
             "outputTokens": 8464,
             "costUsd": 0.831135
         }]),
    ]

    for step_num, step_key, description, calls in steps:
        log.log_step(
            session_number=SESSION_NUMBER,
            step_number=step_num,
            step_key=step_key,
            description=description,
            status="complete",
            api_calls=calls,
        )

    print(f"Logged {len(steps)} session-2 steps.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
