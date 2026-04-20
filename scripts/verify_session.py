"""Run end-of-session verification for renderer-uat session 1."""
import subprocess, os, sys

def get_win_env(name):
    r = subprocess.run(
        ['powershell', '-Command', f"[System.Environment]::GetEnvironmentVariable('{name}', 'User')"],
        capture_output=True, text=True)
    return r.stdout.strip()

for k in ('ANTHROPIC_API_KEY', 'GEMINI_API_KEY', 'OPENAI_API_KEY'):
    v = os.environ.get(k) or get_win_env(k)
    if v:
        os.environ[k] = v

sys.path.insert(0, '.')
import importlib.util

def load_ai_router():
    spec = importlib.util.spec_from_file_location(
        'ai_router', 'ai-router/__init__.py',
        submodule_search_locations=['ai-router'])
    mod = importlib.util.module_from_spec(spec)
    sys.modules['ai_router'] = mod
    spec.loader.exec_module(mod)
    return mod

ar = load_ai_router()
route = ar.route
from ai_router.session_log import SessionLog
from pathlib import Path

SESSION_SET = Path('docs/session-sets/renderer-uat')
log = SessionLog(SESSION_SET)
N = 1

renderer_content = Path('renderer/index.html').read_text(encoding='utf-8')

spec_excerpt = """
Session 1 of 4: Simplify Shell Layout and Navigation

Steps:
1. Refactor renderer/index.html so the primary desktop layout becomes a
   simpler two-pane workspace: fixed left navigation plus a main form canvas
   that uses the remaining horizontal space.
2. Simplify the startup and open-state framing so the eye is drawn first to
   the current form and the primary actions rather than to multiple competing
   controls.
3. Adjust desktop navigation styling to align more closely with the UAT
   Checklist Editor pattern (260px nav pane, calmer styling, 12-14px fonts).
4. Preserve the narrow-screen/mobile navigation behavior.

Creates: None
Touches: renderer/index.html

Human UAT feedback driving this session:
- Too many buttons and places to look at
- Left nav pane (260px) + main form canvas taking remaining space
- Match UAT Checklist Editor: slim top bar with app name + Open Form + Save only
- Nav pane font size 12-14px, calmer hierarchy
- Remove decorative brand section and gradient card wrapper
"""

verification_prompt = f"""## Session Verification Request

### Session
renderer-uat Session 1 of 4: Simplify Shell Layout and Navigation

### Spec
{spec_excerpt}

### Build Results
dotnet build: Contracts and Extractor succeed. Discovery fails with pre-existing reference errors (reference-only project). No test projects.

### Changed File: renderer/index.html
```html
{renderer_content}
```

### Verification Questions
1. Is body a full-viewport flex-column container with topbar as fixed header?
2. Is the decorative card wrapper (app-shell, app-frame, brand section) fully removed?
3. Is the topbar simplified to: app name + filename display + Open Form + Save buttons only?
4. Is workspace a flex container with nav-pane (260px, min-width:200px) left and content-area right with independent scrolling?
5. Is nav-pane styled with 13px nav-button text and compact 11px uppercase heading?
6. Are status pill and Submitted By moved into canvas-header?
7. Does mobile behavior work: nav-pane hidden at <980px, mobile-jump visible?
8. Are appTitle, appDescription, and topbar submitButton JS references correctly removed?
9. Is anything functionally broken?
10. Any security, accessibility, or correctness issues?

Respond VERIFIED or ISSUES_FOUND with specific list.
"""

print('Sending verification prompt...')
print(f'Prompt length: {len(verification_prompt)} chars')

result = route(
    content=verification_prompt,
    task_type='session-verification',
    complexity_hint=70,
    session_set=str(SESSION_SET),
    session_number=N,
)

log.save_session_review(
    session_number=N,
    review_text=result.content,
    round_number=1
)

log.log_step(N, 6, 'session-1/verification',
    f'Cross-provider verification. Model: {result.model_name}. Tokens in={result.input_tokens} out={result.output_tokens}.',
    'complete',
    [{'model': result.model_name, 'taskType': 'session-verification',
      'inputTokens': result.input_tokens, 'outputTokens': result.output_tokens,
      'costUsd': result.cost_usd}]
)

print(f'Model: {result.model_name}')
print(f'Tokens: in={result.input_tokens} out={result.output_tokens}')
cost_str = f'{result.cost_usd:.4f}'
print(f'Cost: ${cost_str}')
print()
print('=== VERIFIER OUTPUT ===')
print(result.content)
