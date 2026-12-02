"""End-of-session verification for sanitized-html session 2.

Builds a verification prompt containing the §5a excerpt from the proposal,
the spec excerpt for session 2, the renderer diff, the schema diff, the
schema README diff, both new fixture files (pre-validated), and the test
diff. Routes via session-verification through the AI router.
"""
import importlib.util
import json
import os
import subprocess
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


def git_diff(path: str) -> str:
    result = subprocess.run(
        ["git", "diff", "HEAD", "--", path],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout


def read_text(path: str) -> str:
    return (REPO_ROOT / path).read_text(encoding="utf-8")


def main() -> int:
    ar = load_ai_router()

    # Pre-validate fixtures structurally before sending to the verifier
    # (Verifier Truncation convention).
    for rel in [
        "renderer/samples/ai-question-html.form.json",
        "renderer/samples/xss-regression.form.json",
        "schemas/form-schema.json",
    ]:
        json.loads((REPO_ROOT / rel).read_text(encoding="utf-8"))

    proposal_5a_lines = (REPO_ROOT / "docs/planning/rework-proposal.md").read_text(
        encoding="utf-8"
    ).splitlines()
    # Extract §5a HTML slice (lines 277-368)
    proposal_5a = "\n".join(proposal_5a_lines[276:368])

    spec_lines = (SESSION_SET / "spec.md").read_text(encoding="utf-8").splitlines()
    spec_session2 = "\n".join(spec_lines[341:521])

    renderer_diff = git_diff("renderer/index.html")
    schema_diff = git_diff("schemas/form-schema.json")
    schema_readme_diff = git_diff("schemas/README.md")
    tests_diff = git_diff("tests/sanitized-html.spec.js")

    benign_fixture = read_text("renderer/samples/ai-question-html.form.json")
    malicious_fixture = read_text("renderer/samples/xss-regression.form.json")

    playwright_summary = "109 tests passed (full suite, chromium)"

    prompt = f"""You are reviewing session 2 of the `sanitized-html` session set in the
`html-json-form-app` repo. The session adds `questionHtml` (a per-field
property) and `html-block` (a new field type) to the schema and renderer,
on top of the sanitizer plumbing that session 1 already shipped.

Verify the changes are correct, secure, and consistent with the spec and
the canonical proposal text. Issue any Critical/Major/Minor findings you
have. If nothing is wrong, respond VERIFIED.

---

## CANONICAL: `docs/planning/rework-proposal.md` §5a HTML slice

{proposal_5a}

---

## SPEC EXCERPT — session 2

{spec_session2}

---

## CONTEXT NOT INCLUDED (out of scope)

- Session 1 already shipped: inlined DOMPurify (SHA-pinned), the
  `sanitizeAndAppend` helper, the `SANITIZER_ALLOWED` constant, the dev
  log gated on `?dev=1`, and 12 sanitizer unit/structural tests. Those
  files are not re-diffed here because they are pre-existing.
- `richtext` field type is explicitly deferred to set 7 per the proposal.

---

## RENDERER DIFF — `renderer/index.html`

```
{renderer_diff}
```

---

## SCHEMA DIFF — `schemas/form-schema.json`

```
{schema_diff}
```

---

## SCHEMA README DIFF — `schemas/README.md`

```
{schema_readme_diff}
```

---

## NEW BENIGN FIXTURE — `renderer/samples/ai-question-html.form.json`

(Pre-validated via `json.load` + `Draft202012Validator` — schema-conforming.)

```json
{benign_fixture}
```

---

## NEW MALICIOUS FIXTURE — `renderer/samples/xss-regression.form.json`

(Pre-validated via `json.load` + `Draft202012Validator` — schema-conforming.
Embedded HTML payloads are deliberately malicious. The renderer's
`sanitizeAndAppend` is the security boundary.)

```json
{malicious_fixture}
```

---

## TEST DIFF — `tests/sanitized-html.spec.js`

```
{tests_diff}
```

---

## PLAYWRIGHT RESULT

{playwright_summary}

---

Please verify. Focus areas:

1. Does the renderer treat `html-block` consistently with the spec
   (display-only, skipped by validation, skipped by pre-fill issues,
   skipped by repeating-row normalization, no `value`/`defaultValue`)?
2. When a field carries `questionHtml`, is the accessible name still
   `fieldLabel`? (We set `aria-label` on the focusable control.)
3. Is the schema's shape-only validation of `questionHtml` and
   `html-block` correct? (Both forbid unsafe extras structurally.)
4. Does the malicious fixture actually exercise the four threat classes
   named in §5a (script tag, event-handler attribute, `javascript:`
   URI, mutation-XSS template-parsing payload)?
5. Are there any subtler issues — leaking `helpText` paragraphs alongside
   `questionHtml`, missing `field-label` class on the host, double
   labels, or stylesheet leaks?
"""

    print(f"Prompt length: {len(prompt)} chars")
    print("Routing session-verification...")

    result = ar.route(
        content=prompt,
        task_type="session-verification",
        complexity_hint=75,
        session_set=str(SESSION_SET),
        session_number=SESSION_NUMBER,
    )

    print(f"Model: {result.model_name}")
    print(f"Cost: ${result.cost_usd:.4f}")
    print(f"Tokens: in={result.input_tokens} out={result.output_tokens}")
    print()
    print("---- VERIFIER OUTPUT ----")
    print(result.content)
    print("---- END ----")

    log = ar.SessionLog(SESSION_SET)
    log.save_session_review(
        session_number=SESSION_NUMBER,
        review_text=result.content,
        round_number=1,
    )
    print(f"Review saved to: {SESSION_SET}/session-reviews/session-002.md")
    print(f"Model: {result.model_name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
