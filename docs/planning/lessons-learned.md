# Lessons Learned

> **Purpose:** Capture durable tactics, failure patterns, and workflow lessons
> that should influence future sessions before the same mistake repeats.
> **Status:** Start small in one file. If this grows too large, split it into a
> `lessons-learned/` folder with a short index and topic files.

Review this file before every AI-led session.

Unlike `project-guidance.md`, which captures durable principles and
conventions, this file is for practical lessons learned from actual execution
in this repo. A lesson that has been applied as the right call in at least
two different contexts is a promotion candidate for Conventions (or, rarely,
Principles) in `project-guidance.md`.

## How To Use This File

- Read it before starting a new session.
- Add entries when a failure, surprise, or avoidable friction reveals a better
  repeatable strategy.
- Prefer short, action-oriented lessons over long retrospectives.
- When a lesson has proven itself in two or more different contexts, propose
  promoting it to `project-guidance.md` — as a Convention if it is a specific
  rule, or a Principle if it is durable strategy. Never delete a lesson; only
  move it.

## Entry Template

Use this structure for new entries:

```markdown
## <Short lesson title>

- **Context:** What kind of work exposed the issue
- **Failure or friction:** What went wrong
- **Lesson:** The durable takeaway
- **Action for future sessions:** What the AI orchestrator should do next time
```

---

## Seed Lessons (carried forward from sibling AI-led projects)

The entries below came in from repositories that used the same workflow
before this one. They describe failure patterns and tactics that are not
specific to any one tech stack — they apply to any project run under the
session-set workflow with the shared AI router. Repo-specific lessons
(HTML, CSS, JS, schema, renderer, extractor) accrue below this block as
they are discovered.

## Share Visual Evidence During UI And E2E Work When Practical

- **Context:** UI and browser-driven sessions
- **Failure or friction:** Pure prose updates make it harder for the human to
  track visual progress or evaluate direction during UI changes and E2E work.
- **Lesson:** Screenshots in the chat are valuable when the overhead is
  reasonable.
- **Action for future sessions:** When already exercising browser flows or UI
  states, include screenshots at meaningful checkpoints when practical.

## Do Not Treat Direct Route Navigation As Proof That UI Navigation Works

- **Context:** Browser automation for workflow coverage
- **Failure or friction:** Tests used direct navigation to states that humans
  normally reach by interacting with controls, which left gaps in proof for
  the actual UI elements.
- **Lesson:** When validating navigation or operability, tests must use the
  same user entry points that a human uses.
- **Action for future sessions:** If the purpose of the test includes proving
  a specific control (button, link, toggle, menu), drive that control
  directly instead of bypassing it with `page.goto()` or equivalent
  shortcuts.

## Styling Issues Need Automated Checks, Not Just Manual Taste Review

- **Context:** Manual review feedback included layout overlap, unreadable
  state treatments, and low-contrast surfaces.
- **Failure or friction:** Styling and accessibility-adjacent problems were
  left mostly to manual discovery.
- **Lesson:** Visual and styling defects that affect usability should have
  automated guardrails.
- **Action for future sessions:** Add browser assertions, accessibility
  checks, and screenshot or visual-regression coverage for key screens and
  reusable components before manual review.

## Spacing And Theme Safety Should Be Centralized Early

- **Context:** UI review found layout, contrast, and readability issues
  across screens.
- **Failure or friction:** Ad hoc margins, padding, and color treatments make
  it too easy for individual screens or states to drift into inaccessible or
  inconsistent presentation.
- **Lesson:** Spacing and color safety need reusable rules (CSS custom
  properties, shared tokens) rather than screen-by-screen cleanup.
- **Action for future sessions:** Prefer shared spacing scales, shared theme
  tokens, and reusable contrast or accessibility guardrails instead of
  scattered visual fixes.

## Send Related Files To The Cross-Provider Verifier Or Disclaim What Is Out Of Scope

- **Collapsed to reference.** Promoted to `project-guidance.md` →
  Conventions → Workflow Expectations. Follow the convention.
- **Original entry preserved below for context.**
- **Context:** End-of-session cross-provider verification via the AI router
- **Failure or friction:** Verification produced false positives claiming
  that related functionality was missing, because the files holding that
  functionality were not included in the verification prompt.
- **Lesson:** The verifier only sees what the prompt includes. If the
  session touches one file in a conceptual area (e.g., form validation),
  related files in the same area should be supplied too, or the prompt
  should explicitly say "related behavior lives in `other-file` and is not
  being changed this session" so the verifier does not hallucinate missing
  code.
- **Action for future sessions:** Before calling the router for
  verification, list related files the verifier might reasonably look for
  and either include them or add a "files not in scope but present in the
  repo" section to the prompt.

## Hard-Asserted Disabled-State Tests Become Regressions When The Feature Gets Enabled

- **Collapsed to reference.** Promoted to `project-guidance.md` →
  Conventions → Testing Conventions. Follow the convention.
- **Original entry preserved below for context.**
- **Context:** Tests that asserted a control was absent or disabled under a
  specific role or feature flag.
- **Failure or friction:** When the feature flag or parameter flipped, those
  tests silently inverted from safeguards into guaranteed regressions. They
  had to be rewritten during verification-driven repair rather than catching
  a real defect.
- **Lesson:** A test that asserts a control is absent under a feature flag
  or parameter is only durable when it targets the role or state that
  genuinely gets that absent state.
- **Action for future sessions:** When writing "disabled state" or "hidden
  control" tests, target the role or state whose product definition mandates
  that absence. Complement with a positive-path test that confirms a
  permitted role or state does see the control. Flag any disabled-state
  test that relies on brittle role or flag behavior as a maintenance risk.

---

## Router-design lessons

These apply to any repo using the AI router. They are carried forward
intentionally because the router configuration and behavior is shared.

## `route(task_type=documentation)` Wraps Content In A Code-Documentation Template

- **Context:** Sessions that generate narrative prose (change logs,
  release notes, summaries) through the AI router.
- **Failure or friction:** The retired Python router's `documentation`
  prompt template (removed in session 3; git history keeps it) is shaped for
  "document this code" work (purpose / public API / usage examples /
  caveats). When the content is narrative meta-prose like a change log,
  the wrapped prompt can produce `Gemini Pro 400 Bad Request` on every
  retry. The same content sent directly to the provider API with the
  repo's system prompt returns 200.
- **Lesson:** The router's per-task-type template meaningfully alters the
  prompt shape. For narrative docs (change logs, READMEs, summaries, any
  free-form prose), use `task_type="summarization"` (no template in
  `prompt-templates/task-types/`, so content passes through raw) rather
  than `task_type="documentation"`, which is reserved for code
  documentation. If a mysterious Gemini Pro 400 surfaces in the router
  but direct API returns 200, suspect the task-template wrapping first.
- **Action for future sessions:** Reserve `task_type="documentation"` for
  code-doc generation. For change logs, release notes, session summaries,
  and similar narrative prose, use `task_type="summarization"`. Consider
  adding a dedicated `change-log` or `narrative` task type with a no-op
  template if this pattern recurs.

## Heuristics That Earn Their Keep: Stop Tuning The Router Complexity Score

- **Context:** AI router complexity scoring (`complexity.weights` and
  `task_type_scores` in `router-config.yaml`). The 1-100 heuristic maps
  every incoming task to a tier via four weighted components (context
  length, keyword signals, task type, explicit hint).
- **Failure or friction:** None — the heuristic works well enough. The
  temptation is to invest engineering in tightening it (embeddings,
  ML-based prediction, per-repo calibration) to squeeze the escalation
  rate lower.
- **Lesson:** The current heuristic plus the 2-try escalation safety net
  is the intended stopping point. When the heuristic misjudges,
  escalation catches it and the metrics log records the pattern. The
  engineering time saved is worth more than the handful of retried API
  calls the tighter heuristic would prevent. Do not introduce ML or
  embeddings here; it is a false economy and a procurement-complication
  risk (more dependencies to vendor-review).
- **Action for future sessions:** If a review surfaces "the router should
  predict complexity better", point at this entry and the comment block
  above `complexity:` in `router-config.yaml`. The only acceptable knob
  changes are adjusting the existing weights or adding keywords to the
  high/low lists — both of which are data entry, not engineering.

## Verifier Selection Is Rule-Based, Not Map-Based

- **Context:** Cross-provider verifier selection (`verification.py`
  `pick_verifier_model`, `router-config.yaml` verification section).
- **Failure or friction:** A static `cross_provider_map` tied specific
  models to specific verifier targets, which ran against the architecture's
  stated vendor-agnosticism goal. Retiring or swapping a model meant
  hunting through a pairing table in addition to the `models:` section.
  It also created the appearance of favoritism to procurement reviewers.
- **Lesson:** Verifier eligibility is a role (different provider, enabled
  as verifier, tier match, cheapest survivor), not a user-to-user
  binding. The RBAC analogy holds: assign permissions to the role, not
  to the named account. Preferred pairings become optional hints that
  only take effect when they survive the rules.
- **Action for future sessions:** When adding a model to
  `router-config.yaml`, add it with `is_enabled_as_verifier: false` until
  calibration data justifies promoting it. When retiring a model, flip
  `is_enabled_as_verifier: false` first, confirm the rules-based fallback
  lands on an acceptable verifier, then remove the entry. Never
  re-introduce a map-first selection pattern.

---

## Repo-specific lessons

## Verifier Disagreements About "Inconsistency" Across Two Representations Are Usually Parse-Or-Canonicalize Context Gaps

- **Context:** End-of-session cross-provider verification where the
  feature involves two representations of the same data — for example,
  a pretty-printed `.form.json` on disk and the compact canonical bytes
  the renderer hashes for a state checksum. Surfaced in
  `print-and-archive` session 2 when the verifier returned a Major
  finding asserting the on-disk JSON must use `deterministicStringify`
  output for the file's checksum to be verifiable.
- **Failure or friction:** The verifier reasoned about the two
  representations as though they had to be byte-identical. They do
  not — the consumer (the future PDF/A CLI) reads the file, *parses*
  it, *re-canonicalizes* the parsed value via the same algorithm the
  renderer ran, and then hashes that canonical form. Pretty-printed
  and compact JSON parse to identical values, which canonicalize to
  identical bytes, which hash to identical digests. The verifier did
  not have the parse→canonicalize→hash sequence stated explicitly in
  the prompt — the design stub described the determinism contract but
  did not bluntly say "the on-disk format is irrelevant to the digest."
- **Lesson:** When a verifier flags an inconsistency between two
  representations of the same data, the most likely cause is a
  missing semantic step in the prompt — typically a "parse" or
  "re-canonicalize" boundary that the verifier could have inferred but
  did not. Reshape the prompt with the boundary stated explicitly,
  ideally with a concrete byte-level walk-through and an example of
  the existing convention (a real file from the repo). Almost always
  this resolves the disagreement on the same model; escalating to a
  different provider is rarely necessary.
- **Action for future sessions:** When the orchestrator disagrees with
  a verifier finding that turns on whether two representations "must
  match," and the spec relies on a parse-or-canonicalize step to
  bridge them, choose `reverify-reshaped` (option c) before
  considering `second-opinion` (option d). The reshape should:
  1. Name the parse and canonicalize steps explicitly.
  2. Walk through the byte-level sequence on a concrete example.
  3. Cite an existing file in the repo that follows the convention,
     to show the verifier the authorial pattern.
  Record the adjudication with `cause="context-gap"` and
  `resolution="reverify-reshaped"` so the metrics surface how often
  this specific failure mode recurs.

## Chromium `:focus-visible` Does Not Engage On Programmatic `.focus()` Without Prior Keyboard Input

- **Context:** Playwright tests that target `:focus-visible`-only styles
  (e.g., focus-ring contrast assertions). Surfaced during
  `a11y-hardening` session 2 while building
  `tests/utils/focus-contrast.js`.
- **Failure or friction:** Calling `await locator.focus()` from a freshly
  loaded page set `:focus` but not `:focus-visible`. The custom
  focus-contrast helper read `outline-width: 0` and reported "Focus
  indicator missing on #open-button" even though the renderer's CSS
  defines a `:focus-visible` outline. Cause: Chromium only matches
  `:focus-visible` when the agent's most-recent input modality is
  keyboard-like; the very first programmatic focus on a page has no
  prior modality and is treated as pointer/script-initiated.
- **Lesson:** To exercise `:focus-visible`-only styles via Playwright,
  the agent must be put in keyboard-input mode before the programmatic
  focus call. The simplest reliable workaround is
  `await page.keyboard.press('Tab')` once at the start of the focus
  measurement; from then on, `locator.focus()` engages
  `:focus-visible` for the rest of the page session. This applies to
  any browser-test session in this repo that wants to assert
  `:focus-visible` styling (focus rings, focus-only color changes,
  focus-driven adjacency rules).
- **Action for future sessions:** Any helper that measures a
  `:focus-visible`-only style should call `await page.keyboard.press('Tab')`
  internally before its first `locator.focus()`. Do not rely on
  `locator.focus()` alone. If a test fails with "Focus indicator
  missing" on an element whose CSS clearly defines a `:focus-visible`
  ring, suspect this gotcha first.

## Verifier Truncation Blinds The Verifier To Defects Inside Large Included Files

- **Collapsed to reference.** Promoted to `project-guidance.md` →
  Conventions → Workflow Expectations during the Step 9 reorganization
  review at the end of the `repo-rework` set, after the orchestrator
  applied this lesson a second time (json.load-validating every
  sample/state JSON before constructing session 3's verification
  prompt). Follow the convention.
- **Original entry preserved below for context.**
- **Context:** End-of-session cross-provider verification where the
  prompt includes a large generated JSON or other multi-kilobyte
  artifact (sample form, schema, config file, exported audit log).
- **Failure or friction:** A prior session refreshed a large generated
  JSON, but the write operation left the prior pass appended after the
  closing brace of the new content, producing invalid JSON (`Extra
  data at char 16178`). Both round-1 and round-2 verification passes
  returned VERIFIED because the verification prompt truncated the
  file to the first 4000 characters — the corruption lived at offset
  16178 and was never in the verifier's context. The existing lesson
  *Send Related Files To The Cross-Provider Verifier* addresses
  missing *related* files; this is a different failure mode — the
  file was included, but only its head was.
- **Lesson:** Truncation in a verification prompt hides defects inside
  the truncated tail. The verifier cannot flag what it cannot see, and
  a `VERIFIED` verdict on a truncated file says nothing about the
  tail. Large or variable-length artifacts (sample forms, schemas,
  config files, exported logs) need a guard that is not *also* based
  on the verifier reading them end-to-end.
- **Action for future sessions:** When a verification prompt includes
  a file larger than the truncation window, do one of:
  1. **Pre-validate in the orchestrator** — run a cheap structural
     check (`json.load`, schema validate, line-count sanity) on the
     file itself, separate from the verifier prompt. For JSON, the
     orchestrator should always parse the file before packaging it.
  2. **Include the file whole**, explicitly raising the prompt size
     budget, when structural integrity matters and the file fits in
     context.
  3. **Chunk and send tail-first or as multiple verifier calls** when
     the file is too large to include whole and the relevant change
     lives somewhere specific.

  Never ship a file whose end the verifier did not see. If the
  session's work *modified* a file's tail (append, replace-all, rewrite)
  and the verifier only saw the head, that is a session-closeout
  defect — re-verify before commit.

## Gemini 2.5 Pro Rejects `thinking_budget: 0`; `summarization` Task Type Misconfigured

- **Collapsed to reference.** Promoted to `project-guidance.md` →
  Conventions → Workflow Expectations during the Step 9 reorganization
  review at the end of the `repo-rework` set, after every narrative
  prose call in the set passed `max_tier=1` to work around the bug.
  Follow the convention. The router-config.yaml fix is still
  outstanding; once it lands the convention can be retired.
- **Original entry preserved below for context.**
- **Context:** Generating narrative prose (change logs, release notes)
  via `route(task_type='summarization')` when the complexity estimate
  exceeds the tier-1 threshold and the router picks `gemini-pro`.
- **Failure or friction:** Session 4 of `renderer-uat` attempted
  `route(content=change_log_prompt, task_type='summarization')`.
  Complexity scored 40 (over the tier-1 threshold of 30), so the router
  picked `gemini-pro`. The API returned `400 Bad Request` on every
  retry. Minimal reproduction: `query(model='gemini-pro',
  content='Write a two-sentence summary.', task_type='summarization')`
  also 400s. Swapping to `task_type='general'` on the same model succeeds
  (200). Inspection of `resolve_generation_params` showed `summarization`
  + `gemini-pro` resolves to `{'thinking_budget': 0}` while `general`
  + `gemini-pro` resolves to `{'thinking_budget': -1}`. Gemini 2.5 Pro
  rejects `thinking_budget: 0` because it cannot fully disable thinking
  (unlike Flash).
- **Lesson:** `router-config.yaml`'s `task_type_params.summarization`
  block sets `thinking_budget: 0` for `gemini-pro`, but that value is
  not legal on Gemini 2.5 Pro. The router does not validate task-type
  parameter combinations against per-model constraints, so a misconfig
  surfaces as a hard 400 at call time. This is different from the
  earlier `documentation`-template 400 (which was a prompt-shape
  issue); this 400 is a generation-parameter issue.
- **Action for future sessions:**
  - **Immediate workaround:** For narrative prose where the router
    might pick Pro, pass `max_tier=1` to force `gemini-flash`, which
    accepts `thinking_budget: 0` and handles summarization well.
  - **Config fix (schedule for a router-tuning session):** Change
    `task_type_params.summarization.gemini-pro.thinking_budget` to a
    minimum legal value for Pro (typically 128, or `-1` for
    adaptive), or exclude `gemini-pro` from the `summarization`
    task-type override so Pro uses its model-level default.
  - **Guard for the future:** Add a validation pass in
    `resolve_generation_params` (or in `load_config`) that rejects
    `thinking_budget: 0` for any Gemini model whose `model_id` begins
    with `gemini-2.5-pro` or newer Pro tiers. A bad config should
    fail at load time, not at call time three retries in.

## Anthropic `output_config.effort: xhigh` Returns 400 On Opus; `architecture` Task Type Misconfigured

- **Context:** Routing a design-opinion request via
  `route(task_type='architecture')` during the `access-code-gate`
  session 2 manual-review checkpoint. The router picked `opus`
  (architecture is tier-3) and applied the `task_type_params.architecture`
  override `effort: xhigh`.
- **Failure or friction:** The Anthropic API returned `400 Bad Request`
  on every retry. `providers.py` sends `output_config.effort` =
  the configured value; the comment block above the model section
  (`# low|medium|high|xhigh`) implies `xhigh` is legal, but Anthropic
  rejects it for `claude-opus-4-6` (and likely Sonnet 4.6 too).
  Session-verification on opus succeeded earlier in the same session
  because its task-type override is `effort: high`, not `xhigh`.
- **Lesson:** `router-config.yaml`'s
  `task_type_params.architecture.opus.effort` value `xhigh` is not
  legal on the current Anthropic model lineup. Same pattern as the
  Gemini Pro `thinking_budget: 0` lesson: per-task-type generation
  params can surface as a hard 400 at call time rather than a config-
  load error. The router does not validate generation_params against
  per-model constraints. This is the third instance of the pattern
  (after the `documentation`-template wrapping and the Gemini Pro
  `thinking_budget: 0` issue); the meta-failure mode — *router-config
  tuning that the model API doesn't accept* — is now established
  enough to call out explicitly.
- **Action for future sessions:**
  - **Immediate workaround:** When routing an architecture-class
    design question and you hit a 400, retry as
    `route(task_type='analysis', max_tier=2)` which uses tier-2
    sonnet or gemini-pro with `effort: medium` /
    `thinking_budget: -1`. Both accept the params and Gemini Pro
    handles design opinions well at $0.003/call.
  - **Config fix (schedule for a router-tuning session):** Either
    (a) downgrade `task_type_params.architecture.opus.effort` from
    `xhigh` to `high`, or (b) if Anthropic does support a higher
    effort tier (e.g., via a new beta), update the value to the
    legal token. Verify by direct API call before re-enabling.
  - **Guard for the future:** Extend the validation pass envisioned
    in the Gemini Pro lesson to also reject Anthropic `effort`
    values outside the model's known accepted set (`low`, `medium`,
    `high`) at load time. A bad config should fail at load, not
    at call time three retries in.
  - **Meta-pattern:** When the router fails with a 400 and the
    direct provider API returns 200 for the same content, suspect
    the per-task-type generation_params override first. The
    `task_type_params` block in `router-config.yaml` is the
    highest-precedence surface and the most common source of
    these errors.

## WebKit Keeps Links Off Tab On Windows But Not On Linux, So The Walk Asks The Browser

- **Context:** Session 14, running the keyboard walk of
  `tests/wcag-checks.spec.js` (SC 2.1.1, 2.4.3) under the `webkit` project;
  corrected in Session 17.
- **Failure or friction:** On Windows the walk reported every `<a href>` as
  "Tab never reaches" on the samples with links (`ai-question-html`,
  `branded-footer-favicon`). Session 14 took that for WebKit everywhere and
  left links out of the expected stops whenever the engine was named
  `webkit`. Playwright's Linux WebKit build does Tab to links, so the walk
  failed in CI on every push.
- **Lesson:** An engine's name does not say what its build does on a platform.
  The Windows build leaves links off Tab, as Safari does by default, and has
  no key that reaches them (`Alt+Tab` does not); the Linux build Tabs to
  them.
- **Action for future sessions:** `keyboardWalk(page)` tries Tab on a link of
  its own and takes the answer from the browser: where links are on Tab they
  are expected stops in document order, and where they are not each is held
  to `tabIndex >= 0`. Test for the behaviour, never for the browser's name.
  Never add `tabindex` to links or skip the test in WebKit. Reaching links in
  real Safari is the Safari + VoiceOver item of the manual checklist in
  `docs/accessibility-conformance.md`.

## Firefox Exposes Tests That Read The Form Before It Has Rendered

- **Context:** Session 14, running `tests/a11y.spec.js` under the `firefox`
  project.
- **Failure or friction:** "a repeating section after Add Row" counted the
  rows straight after opening the form, read 0, and after Add Row found 2
  where it expected 1. Chromium had always drawn the form before the count
  ran, so the race never showed there.
- **Lesson:** Opening a form returns before the sections are drawn in every
  engine; only Chromium's timing hid it. A one-shot read (`count()`,
  `getAttribute()`, `evaluate()`) does not wait, unlike an `expect`
  assertion.
- **Action for future sessions:** Before a one-shot read of rendered form
  content, wait with an `expect(...).toBeVisible()` on an element the read
  depends on (the section's Add Row button here), and run a new spec under
  `--project=firefox` as well as `chromium` before reporting it.

## The Run Of Record Is Windows And CI Is Linux

- **Context:** Sessions 14 to 16 closed on a green Windows run while the
  GitHub Actions workflow failed the same 9 accessibility tests on every
  push, and the site was not deployed. Found and fixed in Session 17.
- **Failure or friction:** Fonts and browser builds differ between the two.
  The runner's DejaVu Sans is wider, so the top bar file name clipped;
  Firefox on Linux has a 12px default for bare `monospace`, not 13px, so
  `<code>` printed under the minimum size; WebKit on Linux Tabs to links, and
  does not match `:focus-visible` on a date control even when a person Tabs
  to it, so the control had no focus ring.
- **Lesson:** A green Windows run says nothing about layout, focus or keyboard
  behaviour on Linux. The Playwright image alone is not the runner either: it
  lacks DejaVu, and without `fonts-dejavu-core` the clipped file name does
  not show.
- **Action for future sessions:** A session that changes layout, focus or
  keyboard behaviour runs the suite in the Linux container with Podman before
  it reports. From the repository root, in PowerShell, with
  `podman-machine-default` running and the image tag matching the installed
  `@playwright/test`:

  ```bash
  podman run --rm --ipc=host -e CI=1 -v .:/repo:ro mcr.microsoft.com/playwright:v1.65.2-resolute sh -c 'apt-get update && apt-get install -y fonts-dejavu-core && mkdir /work && tar -c -C /repo --exclude=./node_modules --exclude=./.[a-z]* . | tar -x -C /work && cd /work && npm ci && npx playwright test'
  ```

  The repository is mounted read-only and copied inside the container, so
  nothing is written to the working tree. After the push, `gh run list` shows
  whether the workflow is green.
