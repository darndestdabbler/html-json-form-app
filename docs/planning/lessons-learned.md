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
Principles) in `project-guidance.md`. See `docs/ai-led-session-workflow.md`
Step 9 (run after the Step 8 notify) for the end-of-session-set reorganization review.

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

## UAT Checklist Files Must Match The Editor Contract

- **Context:** Human-executed UAT checklist preparation
- **Failure or friction:** A custom checklist JSON shape was created even
  though the intended reviewer workflow depended on the checklist editor.
- **Lesson:** UAT checklist files should use the checklist editor schema from
  the start so the human can open, execute, and save results inline without a
  conversion pass later.
- **Action for future sessions:** When preparing human UAT assets, generate the
  JSON directly against the checklist-editor schema and point the human to the
  editor URL in the handoff message.

## Pending Human UAT Must Be Called Out Explicitly

- **Context:** Sessions that prepare a UAT checklist for later human review
- **Failure or friction:** A checklist can exist in the repo without an
  unmistakable handoff, making it easy for the human to miss that the next move
  belongs to them.
- **Lesson:** When UAT is waiting on the human, the handoff must stand out and
  clearly say that progress is paused pending human review unless the human
  overrides it.
- **Action for future sessions:** In the closeout message, name the checklist
  path, link the checklist editor, state that the AI is waiting for the human,
  and offer only low-risk optional side work.

## Share Visual Evidence During UI And E2E Work When Practical

- **Context:** UI and browser-driven sessions
- **Failure or friction:** Pure prose updates make it harder for the human to
  track visual progress or evaluate direction during UI changes and E2E work.
- **Lesson:** Screenshots in the chat are valuable when the overhead is
  reasonable.
- **Action for future sessions:** When already exercising browser flows or UI
  states, include screenshots at meaningful checkpoints when practical.

## Human UAT Must Not Be The First Discovery Point For Broken Controls

- **Context:** Full-application UAT uncovered interactive controls that did
  not behave as a human reviewer expected — navigation elements, toggles,
  conditional sections, and reload/refresh behavior.
- **Failure or friction:** Automation had proved some outcomes and surface
  reachability, but it had not comprehensively proved that the same
  interactive controls worked through the real user path.
- **Lesson:** Basic operability defects should be caught before UAT by a mix of
  unit tests, DOM-level tests, and browser automation that explicitly
  exercises the real controls.
- **Action for future sessions:** Before asking the human to run UAT on a UI
  workflow, ensure that the supported buttons, toggles, conditional fields,
  validation messages, and save-and-reload behaviors already have automated
  coverage.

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

- **Context:** UAT feedback included layout overlap, unreadable state
  treatments, and low-contrast surfaces.
- **Failure or friction:** Styling and accessibility-adjacent problems were
  left mostly to manual discovery.
- **Lesson:** Visual and styling defects that affect usability should have
  automated guardrails.
- **Action for future sessions:** Add browser assertions, accessibility
  checks, and screenshot or visual-regression coverage for key screens and
  reusable components before human UAT.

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

## UAT Checklists Must Include Explicit Test Data And Search Terms

- **Collapsed to reference.** The same guidance is already captured — with
  equivalent specificity — in `project-guidance.md` → Conventions → Human
  UAT And Checklist Editor: *"Include concrete test data (sample filename,
  field values, expected saved values) in the `HumanAction` field for any
  step that involves loading, filling, or saving a form."* Follow the
  convention.
- **Original entry preserved below for context.**
- **Context:** Human-executed UAT where checklist items asked the reviewer to
  use search or filter controls without specifying what to search for.
- **Failure or friction:** The reviewer does not know the seeded test data
  and should not have to guess or explore to find usable inputs.
- **Lesson:** UAT checklists should include concrete search terms, filter
  values, sample filenames, field values, and other test data the reviewer
  needs so they can execute each step without prerequisite investigation.
- **Action for future sessions:** When generating human-UAT checklists,
  include specific examples in the HumanAction field for any step that
  involves searching, filtering, loading a sample, or selecting by name.
  Reference the seed data source if the reviewer needs to find additional
  examples.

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

## Every UAT Checklist Item Must Be Pre-Tested In Playwright Before The Human Runs The Checklist

- **Context:** Human UAT runs where the checklist was handed off without an
  accompanying Playwright suite that drove each item's steps end-to-end.
- **Failure or friction:** The human discovered multiple blocking defects on
  the first pass — uncaught console errors the moment a view rendered,
  controls that gated access to the very content the checklist wanted to
  evaluate, disabled buttons that should have been enabled, missing data in
  populated lists. Every one of those defects is something a Playwright test
  with the same steps and same parameters would have caught during the
  session that shipped the feature.
- **Lesson:** A UAT checklist is a human-judgment layer, not an operability
  gate. Handing the human a checklist without first proving the steps run
  end-to-end in an automated browser test inverts the testing hierarchy:
  the human becomes the first automation pass. That's slow, frustrating,
  and it burns goodwill. Every checklist item must have a Playwright test
  that drives the same steps with the same parameters before the checklist
  is committed and the human is notified. For aesthetic/judgment items,
  the Playwright test still exercises the sequence and asserts a reachable
  live state so the human is rendering judgment on a verified-live UI, not
  debugging exceptions.
- **Action for future sessions:** Before committing a UAT checklist, run
  `route(task_type="uat-coverage-review")` on the checklist + Playwright
  file pair and confirm VERIFIED. If it returns mismatches, fix them
  before notifying the human.

---

## Router-design lessons

These apply to any repo using the AI router. They are carried forward
intentionally because the router configuration and behavior is shared.

## `route(task_type=documentation)` Wraps Content In A Code-Documentation Template

- **Context:** Sessions that generate narrative prose (change logs,
  release notes, summaries) through the AI router.
- **Failure or friction:** The `documentation` prompt template at
  `ai-router/prompt-templates/task-types/documentation.md` is shaped for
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

## Verifier Truncation Blinds The Verifier To Defects Inside Large Included Files

- **Context:** End-of-session cross-provider verification where the
  prompt includes a large generated file (e.g., a UAT checklist JSON).
- **Failure or friction:** Session 4 of the `renderer-uat` set refreshed
  `renderer-uat-checklist.json` but the write operation left the prior
  completed pass-1 checklist appended after the closing brace of the
  new content, producing invalid JSON (`Extra data at char 16178`).
  Both round-1 and round-2 verification passes returned VERIFIED
  because the verification prompt truncated the checklist to the
  first 4000 characters — the corruption lived at offset 16178 and
  was never in the verifier's context. The existing lesson *Send
  Related Files To The Cross-Provider Verifier* addresses missing
  *related* files; this is a different failure mode — the file was
  included, but only its head was.
- **Lesson:** Truncation in a verification prompt hides defects inside
  the truncated tail. The verifier cannot flag what it cannot see, and
  a `VERIFIED` verdict on a truncated file says nothing about the
  tail. Large or variable-length artifacts (checklists, config files,
  sample data) need a guard that is not *also* based on the verifier
  reading them end-to-end.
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
