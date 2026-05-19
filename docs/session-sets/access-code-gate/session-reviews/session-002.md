# Verification Round 1

**VERIFIED**

All five checks pass. Detailed findings below.

---

### Check 1: Verbatim security-boundary paragraph

The block-quoted paragraph in `schemas/README.md` is character-identical to the canonical paragraph in `rework-proposal.md` §5d and to the reproduction in the spec's Maintenance Rules section. Compared: italic markers (`*access-code gate*`), em dash (`—`), backtick-wrapped `.form.json`, line breaks, and trailing sentence. No drift.

### Check 2: `accessCode.unlockedAt` schema + renderer correctness

- **Schema:** Added as `"type": "string", "format": "date-time"` inside the `accessCode` object definition. Not listed in `required` — correctly optional.
- **Renderer:** The stamp `state.formData.accessCode.unlockedAt = new Date().toISOString()` fires inside `attemptUnlock`, gated by `(state.formData && state.formData.accessCode && typeof state.formData.accessCode === "object")`, positioned after the hash-match check and before `renderForm()`. The stamp only executes on a successful unlock path. A never-unlocked form never reaches this code, so `unlockedAt` is never written. The value flows to disk via the existing `state.formData` serialization on Save.

### Check 3: No audit-correlation framing

The only occurrences of audit-adjacent language in the diff are **negations**: the schema description says "the renderer never writes a token fingerprint, hash echo, or other audit-correlation data" and the README property row says "no claim that the timestamp can attribute a submission to any specific person." Both are explicitly disclaiming audit capability, consistent with §5d's prohibition. No instances of "audit trail", "auditor", "non-repudiation", or "proof the submitter held the code" appear in positive/affirmative framing in the access-code context.

### Check 4: Playwright tests exercise the new behavior

| Regression scenario | Catching assertion |
|---|---|
| Stamp dropped after unlock | `expect(saved.accessCode).toHaveProperty('unlockedAt')` + ISO 8601 regex + Date parse + time-window bounds |
| Stamp incorrectly added on never-unlocked save | `expect(saved.accessCode).not.toHaveProperty('unlockedAt')` after confirming gate is still visible |
| Unhashed code leaks into saved JSON | `expect(serialized).not.toContain(SAMPLE_CODE)` on the full `JSON.stringify` output |
| Original `hashAlgorithm`/`hash` corrupted | Explicit equality checks against `'SHA-256'` and `SAMPLE_HASH` |

Both tests use proper download-capture (`saveDownloadedForm`) and file-read (`readSavedForm`) helpers, exercising the real Save path rather than mocking state.

### Check 5: No leakage of unhashed code or hash echoes

The renderer writes exactly one field (`unlockedAt`) containing exactly one `new Date().toISOString()` string. No code value, no hash echo, no fingerprint. The Playwright test enforces this at the serialized-JSON level with `not.toContain(SAMPLE_CODE)` and confirms the original `hash` field is preserved unchanged (not duplicated elsewhere).
