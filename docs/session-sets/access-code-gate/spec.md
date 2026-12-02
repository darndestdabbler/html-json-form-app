# Access Code Gate Spec

> **Purpose:** Add an optional per-recipient unlock gate to the
> renderer. A form author hashes a GUID, ships the GUID via email
> (or other side channel), and the renderer confirms the supplied
> code against the schema-embedded hash before revealing the form.
> The gate is an *access-code gate*, not an authentication boundary
> — that limitation is documented verbatim in the schema doc.
> **Created:** 2026-05-18
> **Session Set:** `docs/session-sets/access-code-gate/`
> **Prerequisite:** `repo-rework` session set complete
> (`docs/session-sets/repo-rework/change-log.md` exists). Strategic
> source-of-truth: `docs/planning/rework-proposal.md` §5d.
> **Workflow:** Orchestrator → AI Router → Cross-provider verification,
> per `docs/ai-led-session-workflow.md`.
> **Authority for scope:** The human directed this set as session set
> 5 of the seven-set rework sequence in `rework-proposal.md` §6,
> scaffolded by `set-scaffolding`. Per the named scope of the
> "Manual Review For Visual And Trust-Sensitive Output Changes"
> Principle in `docs/planning/project-guidance.md`, this set carries
> a mandatory human-review checkpoint covering the unlock UI's
> trust signals.

---

## Project Overview

The user's working pattern: a form author needs to send a `.form.json`
to a specific recipient and would like a light-touch gate that
discourages casual sharing. The gate is a hashed single-GUID
shared secret: the author generates a GUID, hashes it (SHA-256),
embeds the hash in the schema, and emails the unhashed GUID to the
recipient. The recipient either clicks a `?code=<guid>` link or
pastes the GUID into the unlock prompt. The renderer hashes the
supplied value via Web Crypto, compares it against the stored hash
with a constant-time helper, and unlocks the listed sections on
match.

This is **not authentication**. Because evaluation happens entirely
in the browser, the entire `.form.json` payload (including any
AI-prefilled data) is downloaded to the user's machine *before* the
gate is checked — it is visible in the browser's developer-tools
Network panel regardless of whether the user knows the code. The
schema doc must reproduce this limitation verbatim so future form
authors cannot misread the gate as a privacy boundary. The verbatim
paragraph lives in `rework-proposal.md` §5d and is reproduced in
the "Maintenance Rules" section of this spec for verifier context.

Design rationale and the explicit "deferred double-GUID / OTP"
decision live in `rework-proposal.md` §5d; this spec references
that section rather than restating it.

No print-output, branding, sanitizer, or batch-validation work
happens in this set. Those landed (or will land) in sets 2-4 and
6-7.

---

## Feature 1: `accessCode` schema block + Web Crypto hashing + unlock paths

### Scope

- Schema gains an **optional** top-level `accessCode` block:
  ```json
  "accessCode": {
    "hashAlgorithm": "SHA-256",
    "hash": "<hex of SHA-256(code)>",
    "unlockMessage": "Please enter the access code from the email.",
    "lockedSections": ["all"]
  }
  ```
  - `hashAlgorithm` — currently always `"SHA-256"`. Schema-enum
    that value so future algorithm additions are explicit
    additions rather than silent expansion.
  - `hash` — lowercase hex string of the SHA-256 digest of the
    unhashed code (64 hex characters).
  - `unlockMessage` — human-readable prompt shown above the
    unlock input.
  - `lockedSections` — array of section IDs to gate. The literal
    value `["all"]` gates the entire form; an array of section
    IDs gates only those sections (the form's top-level metadata
    and any non-listed sections remain visible).
- **URL-param auto-unlock path.** If the renderer is opened with
  `?code=<value>`, it hashes `<value>` immediately on form load
  and attempts unlock silently — no extra click required. On
  match: unlock and clear the parameter from the displayed URL
  (history `replaceState`) so the GUID does not linger in the
  address bar.
- **Paste/manual unlock path.** If no `?code=` is present, or
  the URL-param value does not match, the renderer surfaces a
  blocking unlock screen showing `unlockMessage`, a single text
  input (autocomplete off), an Unlock button, and a status line.
  On mismatch: a generic "That code did not match" message (no
  hint about how close the value was). On match: unlock and
  surface the form.
- **Locked-section behavior.** Sections named in `lockedSections`
  are not rendered until unlock; their navigation entries are
  hidden too. Sections outside `lockedSections` render normally
  before unlock (the typical pattern: a small introductory
  section with the unlock prompt is visible, the substantive
  sections are gated).
- **Constant-time comparison helper.** All hash comparisons go
  through a small `constantTimeEquals(hexA, hexB)` helper that
  compares the two hex strings byte-by-byte without short-
  circuiting. The string-equality operator is the wrong tool
  even at the millisecond scale; the helper is the contract.

### Standards

- The `accessCode` block is **optional** — schemas without it
  load as they do today, with no unlock prompt and no behavior
  change. Existing samples and consumers must still load
  cleanly.
- `crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))`
  is the only digest path. No third-party crypto library, no
  fallback for browsers without Web Crypto (Web Crypto is
  baseline in every browser the renderer targets).
- `constantTimeEquals` is a pure function over two hex strings.
  Strict-unit-tested without DOM setup.
- The Web Crypto `digest` call is the only async boundary in the
  unlock path. Keep the hash-and-compare wrapper isolated so the
  pure logic can be unit-tested independently of the async edge.
- Locked-section gating uses the existing section-render path
  (the renderer already filters sections by `visibleWhen`).
  Reuse that filtering rather than duplicating the section
  iteration.
- The unlock input never auto-submits on paste — the user
  presses Unlock or Enter inside the input. Surprising auto-
  submission on paste has been a usability issue in similar
  flows.
- No `accessCode` value ever appears in saved JSON. The renderer
  records only `accessCode.unlockedAt` (ISO 8601 UTC timestamp,
  set at the moment of successful unlock) on the in-memory
  state, and that field flows to disk on Save. No token
  fingerprint, no audit-correlation claim — the proposal §5d
  explicitly forbids those.

---

## Feature 2: Schema doc security-boundary paragraph + manual-review checkpoint + unlock metadata

### Scope

- **Schema doc security-boundary paragraph.** `schemas/README.md`
  carries the verbatim paragraph from `rework-proposal.md` §5d
  immediately adjacent to the `accessCode` field definition.
  The paragraph is reproduced in the Maintenance Rules section
  below for verifier-context purposes.
- **Saved `accessCode.unlockedAt` metadata.** On successful
  unlock, the in-memory state stamps `accessCode.unlockedAt`
  with an ISO 8601 UTC timestamp. The field is preserved on
  Save (so a reopened submitted form still shows it). The field
  is omitted on a never-unlocked form.
- **No audit-correlation framing.** The schema doc and any
  renderer JSDoc must avoid language like "audit trail",
  "auditor", "non-repudiation", or "proof the submitter held
  the code". The browser cannot back any of those claims and
  past drafts of this feature drifted that direction.
- **Mandatory manual-review checkpoint** (per the Manual
  Review Principle):
  - A human opens a sample form whose schema carries an
    `accessCode` block.
  - Attempts an obviously wrong code, confirms the mismatch
    message reads as informative but non-revealing.
  - Attempts the correct code, confirms the unlock UI reads
    as trustworthy and as a *gate*, not as an
    authentication promise.
  - Reloads with `?code=<correct-guid>` in the URL, confirms
    the silent unlock works and the URL parameter is
    cleared from the visible address bar.
  - Confirms `accessCode.unlockedAt` appears in the saved
    JSON and that no token fingerprint or hash echo
    appears.
  - The human's go/no-go is recorded in the activity log
    alongside any qualitative comments.

### Standards

- The schema doc's verbatim security-boundary paragraph is a
  **rule, not a checklist artifact** — no JSON file generated.
  The verbatim text lives in `schemas/README.md` exactly as
  reproduced from `rework-proposal.md` §5d.
- The unlock UI uses native form controls (`<input
  type="password" autocomplete="off">`) so password-manager
  noise is minimized. The "Unlock" button is a native
  `<button>` with the project's existing focus-ring tokens.
- Mismatch messaging is generic. Do not surface the user-typed
  value, the expected hash, or anything that helps an attacker
  iterate.
- The unlock attempt is keyboard-only friendly: Enter inside the
  input triggers Unlock, Esc clears the input.
- The Playwright structural assertions cover the wiring (the
  input exists, mismatch shows the generic message, match
  reveals gated sections, `?code=` auto-unlocks, the saved
  JSON carries `unlockedAt` after a successful unlock). The
  *trust signal* assessment is the manual-review checkpoint.

---

## Session Plan

### Session 1 of 2: `accessCode` schema block + Web Crypto hashing + unlock paths

**Steps:**

1. **Re-read `docs/planning/rework-proposal.md` §5d** and confirm
   the scope below matches it. If anything diverges, the proposal
   wins and the spec is corrected (per
   `set-scaffolding/spec.md` Maintenance Rules). Note in
   particular the deferred "double-GUID / OTP" decision and the
   verbatim security-boundary paragraph.
2. **Extend `schemas/form-schema.json`** with the optional
   top-level `accessCode` block (`hashAlgorithm`, `hash`,
   `unlockMessage`, `lockedSections`). Enum `hashAlgorithm` to
   `"SHA-256"` for now.
3. **Implement `constantTimeEquals(hexA, hexB)`** in the
   renderer's testable layer of `renderer/index.html`. Pure
   function over two hex strings.
4. **Implement the unlock hash-and-compare wrapper** using
   `crypto.subtle.digest('SHA-256', …)` and
   `constantTimeEquals`. Keep the async boundary thin so the
   inner logic stays pure.
5. **Implement the locked-section gating.** Reuse the
   existing section-render filter so locked sections (and
   their navigation entries) are absent from the DOM until
   unlock.
6. **Implement the paste/manual unlock UI.** Native input,
   Unlock button, generic mismatch message, no auto-submit
   on paste, Enter-to-submit, Esc-to-clear.
7. **Implement the URL-param auto-unlock path** (`?code=…`).
   On match, `history.replaceState` to clear the parameter
   from the displayed URL. On mismatch, fall through to the
   paste/manual flow.
8. **Strict unit tests** for `constantTimeEquals` and the
   hash-and-compare wrapper (mocking `crypto.subtle.digest`
   is acceptable so the unit layer stays fast; an
   integration test will exercise the real Web Crypto
   path). Route the test-skeleton draft via
   `route(task_type="test-generation")`; the orchestrator
   reviews and integrates.
9. **Playwright structural assertions.** Sample form with
   `accessCode` set: locked sections absent before unlock,
   paste-flow unlocks the form, mismatch shows the generic
   message, `?code=<correct>` auto-unlocks and the URL
   parameter is cleared.
10. **Playwright run.** Full suite green.
11. **Cross-provider session verification** via
    `route(task_type="session-verification")`. Include the
    renderer diff (new helpers, unlock UI, gating), the
    schema diff (`accessCode` block), and the §5d extract
    from the proposal. Disclose that the verbatim security-
    boundary paragraph and the manual-review checkpoint land
    in session 2 and are intentionally out of scope here.
12. **Commit + push + notify.** Message: "Session 1 of 2
    (access-code-gate): accessCode schema + hashing +
    unlock paths".

**Creates:** `tests/access-code-gate.spec.js` (or split per
orchestrator judgment),
`docs/session-sets/access-code-gate/session-reviews/session-001.md`,
`renderer/samples/access-coded-sample.form.json` (a small fixture
schema carrying an `accessCode` block — the unhashed code value
is also recorded in the orchestrator's activity log so the human
can manually unlock it).
**Touches:** `renderer/index.html`, `schemas/form-schema.json`.
**Ends with:** `accessCode` block defined; unlock UI live;
URL-param auto-unlock and paste flows working; locked sections
hidden until unlock. Playwright green. Verification VERIFIED.
**Progress keys:** `session-1/proposal-reread`,
`session-1/schema-accesscode`,
`session-1/constant-time-equals`,
`session-1/hash-compare-wrapper`,
`session-1/locked-section-gating`,
`session-1/paste-unlock-ui`,
`session-1/url-param-unlock`,
`session-1/unit-tests`,
`session-1/playwright-structural`,
`session-1/playwright`,
`session-1/verification`,
`session-1/commit-push-notify`.

---

### Session 2 of 2: Schema doc + unlock metadata + manual-review checkpoint + set close

**Steps:**

1. **Re-read `rework-proposal.md` §5d** one more time and
   reconcile any drift introduced in session 1. Confirm the
   verbatim security-boundary paragraph text below matches
   the proposal byte-for-byte before pasting it into
   `schemas/README.md`.
2. **Reproduce the verbatim security-boundary paragraph** in
   `schemas/README.md` adjacent to the `accessCode` field
   definition. The paragraph text is the canonical one in
   `rework-proposal.md` §5d (reproduced in this spec's
   Maintenance Rules for verifier context).
3. **Implement `accessCode.unlockedAt` metadata.** On
   successful unlock, stamp the in-memory state with an
   ISO 8601 UTC timestamp. Preserve on Save. Omit on a
   never-unlocked form.
4. **Audit for audit-correlation drift.** Grep the
   renderer, schema, and schema README for "auditor",
   "audit trail", "non-repudiation", or "proof". Any
   matches in the access-code context are corrected to
   the §5d framing (a *gate*, not an authentication
   boundary).
5. **Playwright structural assertions for `unlockedAt`:**
   the saved JSON carries `accessCode.unlockedAt` after a
   successful unlock, and the field is absent from a never-
   unlocked saved form.
6. **Playwright run.** Full suite green.
7. **Cross-provider session verification.** Include the
   schema README diff, the renderer diff for `unlockedAt`,
   and the §5d extract from the proposal. Explicitly cite
   the verbatim paragraph reproduction so the verifier can
   confirm it matches §5d.
8. **Pre-validate any large fixture JSON in the orchestrator**
   (`json.load`) before sending it to the verifier, per the
   `Verifier Truncation` convention in
   `docs/planning/project-guidance.md`.
9. **Mandatory manual-review checkpoint.** The orchestrator:
   - Serves the renderer locally (`npx http-server renderer
     -p 8080 -c-1`).
   - Loads the `renderer/samples/access-coded-sample.form.json`
     fixture from session 1.
   - Asks the human to try a wrong code, confirm the
     mismatch message is informative but non-revealing.
   - Asks the human to try the correct code (the unhashed
     GUID is in the session-1 activity-log entry), confirm
     the unlock UI reads as a gate and not as an
     authentication promise.
   - Asks the human to reload with `?code=<correct-guid>` in
     the URL and confirm the silent unlock works and the
     parameter is cleared from the visible address bar.
   - Asks the human to Save and confirm `accessCode.unlockedAt`
     appears in the saved JSON with no token fingerprint or
     hash echo.
   - Records the human's go/no-go and any qualitative
     comments in the activity log via `log.log_step()`.
   - If the human flags a defect, fix it and re-issue the
     checkpoint. Do not close the session until the human's
     go is recorded.
10. **Generate `change-log.md` for the `access-code-gate`
    set** via `route(task_type="summarization", max_tier=1)`.
    Last session of the set, so the change-log lands with
    this session's commit (per workflow Step 8).
11. **Commit + push + notify.** Message: "Session 2 of 2
    (access-code-gate): schema doc + unlock metadata +
    manual-review checkpoint + set close".
12. **Step 9 reorganization review** (post-notify) per the
    workflow. Likely candidates: the `constantTimeEquals`
    pattern may justify a project-guidance Convention if
    additional crypto consumers surface; the review is
    mandatory either way.

**Creates:**
`docs/session-sets/access-code-gate/change-log.md`,
`docs/session-sets/access-code-gate/session-reviews/session-002.md`.
**Touches:** `renderer/index.html`, `schemas/README.md`,
`tests/access-code-gate.spec.js` (extended).
**Ends with:** Set `access-code-gate` marked complete with a
change-log. Verbatim security-boundary paragraph published in
`schemas/README.md`. `accessCode.unlockedAt` metadata live and
visually confirmed by the human. Playwright green.
Reorganization review complete.
**Progress keys:** `session-2/proposal-reread`,
`session-2/security-boundary-paragraph`,
`session-2/unlocked-at-metadata`,
`session-2/audit-correlation-grep`,
`session-2/playwright-structural`,
`session-2/playwright`,
`session-2/verification`,
`session-2/json-prevalidate`,
`session-2/manual-review`,
`session-2/change-log`,
`session-2/commit-push-notify`,
`session-2/reorganization-review`.

---

## Maintenance Rules For This Session Set

- **The `rework-proposal.md` §5d is canonical.** When this spec
  and the proposal disagree about scope, the proposal wins and
  the spec is corrected. New questions (e.g., a real second-
  factor need) go to a future proposal revision, not into the
  spec by stealth.
- **`accessCode` is additive — no deletion, no rename of any
  existing schema field.** Existing samples without an
  `accessCode` block must still load cleanly with zero unlock
  UI surfaced. No special verifier disclosure required on
  those grounds.
- **The security-boundary paragraph is verbatim.** The text
  below is the canonical paragraph from `rework-proposal.md`
  §5d. Session 2 reproduces this paragraph byte-for-byte in
  `schemas/README.md`. Do not paraphrase, soften, or shorten:
  >
  > This is an *access-code gate*, not an authentication
  > boundary. Because evaluation happens in the browser, the
  > entire `.form.json` payload (including any AI-prefilled
  > data) is downloaded to the user's machine before the gate
  > is checked — it is visible in the browser's developer-tools
  > Network panel regardless of whether the user knows the
  > code. Do not use this mechanism to protect highly
  > sensitive PII, and do not rely on it to attribute a
  > submission to any specific person. For either of those, a
  > server-side verification step is required and this
  > single-file renderer is the wrong tool.
- **Manual review checkpoint is MANDATORY for this set** per
  the named scope of the `Manual Review For Visual And
  Trust-Sensitive Output Changes` Principle in
  `docs/planning/project-guidance.md` — the unlock screen is
  one of the four named surfaces. The human's go is required
  before session 2 is marked complete.
- **No authentication framing in renderer or doc text.** The
  audit-correlation grep in session 2 step 4 enforces this
  rule. "Audit trail", "auditor", "non-repudiation", "proof
  the submitter held the code" — all are forbidden in
  access-code context.
- **No third-party crypto.** All hashing goes through
  `crypto.subtle.digest`. No CDN, no inlined library, no
  fallback. The renderer's single-file delivery target stays
  intact.
- **Playwright pass-condition for the set:** the full
  `npx playwright test` suite is green at the end of every
  session. Structural unlock-flow assertions (input exists,
  mismatch shows the generic message, match reveals gated
  sections, `?code=` auto-unlocks, saved JSON carries
  `unlockedAt`) are hard failures; trust-signal judgment is
  reserved for the manual-review checkpoint.
- **Route narrative prose via `route(task_type="summarization",
  max_tier=1)`** per the existing Workflow Expectations
  convention — applies to change-log generation in session 2.
  Spec authoring itself is not routed; this set authors none.

End of spec.
