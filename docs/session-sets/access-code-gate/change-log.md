# access-code-gate -- change log

This session set introduces an optional, per-recipient unlock gate to the form renderer, scoped to `rework-proposal.md` Section 5d. This gate allows form authors to protect form content behind a hashed GUID, provided to the recipient via a side channel. The renderer handles the cryptographic comparison in-browser, revealing the form's content upon a successful match. This mechanism functions strictly as an *access-code gate*, not an authentication boundary, a limitation explicitly documented in the schema to prevent misinterpretation.

## Sessions

### Session 1 of 2 (access-code-gate): accessCode schema + hashing + unlock paths
*   Added the optional `accessCode` block to `schemas/form-schema.json`, including `hashAlgorithm` (SHA-256 enum), `hash`, `unlockMessage`, and `lockedSections`.
*   Implemented Web Crypto SHA-256 hashing for submitted codes, a constant-time comparison helper, and both URL-parameter (`?code=`) and manual paste unlock paths.
*   Introduced locked-section gating, ensuring sections specified in `lockedSections` are hidden and unnavigable until a successful unlock.

### Session 2 of 2 (access-code-gate): schema doc + unlock metadata + manual-review checkpoint + set close
*   Reproduced the verbatim security-boundary paragraph from `rework-proposal.md` Section 5d into `schemas/README.md` and added an `accessCode` property table.
*   Added the `accessCode.unlockedAt` (ISO 8601 UTC timestamp) field to `schemas/form-schema.json`, stamped on successful unlock, and preserved on form saves.
*   Implemented post-unlock focus behavior, moving keyboard focus to the first revealed section heading, and passed the mandatory human manual-review checkpoint for the unlock UI's trust signals.

## Files touched

*   `docs/session-sets/access-code-gate/change-log.md`
*   `docs/session-sets/access-code-gate/session-reviews/session-001.md`
*   `docs/session-sets/access-code-gate/session-reviews/session-002.md`
*   `renderer/index.html`
*   `renderer/samples/access-coded-sample.form.json`
*   `schemas/form-schema.json`
*   `schemas/README.md`
*   `tests/access-code-gate.spec.js`

## Carry-forward decisions

*   **Router-config issue with `effort='xhigh'` for `architecture` task type**: During this set, `task_type='architecture'` returned a 400 from Anthropic on Opus because `router-config.yaml` sets `effort='xhigh'`, which the Anthropic API does not accept. This was worked around by using `task_type='analysis'` (sonnet/gemini-pro tier) for design opinions. This finding should be logged as a lesson learned alongside the pre-existing Gemini 2.5 Pro `thinking_budget:0` lesson.
*   **Post-unlock focus**: The deferred design question regarding post-unlock keyboard focus was resolved with option (b) during Session 2's manual review: focus moves to the first revealed section heading. This decision was informed by an AI-router opinion.
*   **Deferred double-GUID/OTP path**: The decision to implement a single-GUID access code, rather than a double-GUID or OTP path, was carried forward from `rework-proposal.md` Section 5d and remains the current scope.

The `access-code-gate` set is complete. Playwright is green, with 94 passing tests.
