# Verification Round 1

## Verification Analysis

### Criterion 1: Faithful Translation

**access-code-gate ↔ §5d** — Faithful. All §5d elements are present: `accessCode` schema block (all four fields match the proposal's JSON example), Web Crypto hashing, constant-time comparison, URL-param and paste flows, `unlockedAt`-only metadata (no token fingerprint, no audit-correlation claim), deferred double-GUID, verbatim security-boundary paragraph, manual-review checkpoint. The spec's elaboration of `lockedSections` per-section behavior (beyond the `["all"]` example in §5d) is consistent with the array type's design intent, not unauthorized scope.

**sanitized-html ↔ §5a HTML slice** — Faithful. `questionHtml` per-field with `fieldLabel` as plain-text fallback, `html-block` display-only field type, DOMPurify inlining with `RETURN_DOM_FRAGMENT` + `appendChild`, allowlist matches the proposal's tag list, `style` attributes blocked, dev-time sanitization-removal logging, security-model sentence, SHA pinning of placeholder scripts, manual-review checkpoint. `richtext` correctly deferred to set 7.

**controls-and-branding-polish ↔ §5a remainder + §5e** — Faithful with one gap (see Minor issue #1 below). `richtext` behind a schema flag, repeating min/max with inline error, `colors.secondary`/`colors.danger`, `footer.text`/`footer.html` (sanitized), `favicon`, contrast warnings in validation summary. Implementation matches proposal.

### Criterion 2: Session Counts

| Set | §6 table | Spec | session-state.json | Match |
|---|---|---|---|---|
| access-code-gate | 2 | 2 | `totalSessions: 2` | ✅ |
| sanitized-html | 2 | 2 | `totalSessions: 2` | ✅ |
| controls-and-branding-polish | 3 | 3 | `totalSessions: 3` | ✅ |

### Criterion 3: Manual-Review Checkpoints

All three specs invoke the checkpoint correctly:

- **access-code-gate** — Session 2, Step 9: wrong-code mismatch, correct-code unlock, `?code=` auto-unlock, `unlockedAt` in saved JSON. Authority line cites the Principle by name and named scope (unlock UI trust signals). ✅
- **sanitized-html** — Session 2, Step 11: benign HTML renders correctly, malicious payloads stripped, dev-log surfaces removals, screen reader picks up `fieldLabel`, `html-block` excluded from validation summary. Authority line cites the Principle (sanitizer allowlist). ✅
- **controls-and-branding-polish** — Session 3, Step 9: secondary/danger colors, footer, favicon, contrast warning on deliberately-failing sample. Authority line cites the Principle (brand colors). ✅

### Criterion 4: Schema-Addition Disclosures

- **access-code-gate**: `accessCode` block (Feature 1 Scope, with all four sub-fields). ✅
- **sanitized-html**: `questionHtml` per-field property (Feature 2 Scope), `html-block` enum value (Feature 2 Scope + Session 2 Step 2). ✅
- **controls-and-branding-polish**: `richtext` enum (Session 1 Step 5), `repeatingMin`/`repeatingMax` (Session 1 Step 5), `colors.secondary`/`colors.danger` (Session 2 Step 2), `footer` block (Session 2 Step 2), `favicon` (Session 2 Step 2). ✅

### Criterion 5: Sanitizer Dependency Chain

Set 6 spec establishes `sanitizeAndAppend` in Feature 1 Standards as "the only path the renderer uses to surface AI-emitted HTML."

Set 7 spec's Prerequisite line states: *"The `richtext` field type and `footer.html` both depend on the sanitizer plumbing (`sanitizeAndAppend`, `SANITIZER_ALLOWED`) shipped in set 6."* The prerequisite condition is `sanitized-html/change-log.md` exists.

Explicit and correct. ✅

### Criterion 6: DOMPurify SHA Pinning

Set 6 spec, Session 1, Step 2: *"Pick the latest DOMPurify stable release, download its release artifact, compute its SHA-256, and update `EXPECTED_SHA256` / `$ExpectedSha256` in `scripts/update-dompurify.sh` and `scripts/update-dompurify.ps1` from `PENDING-SET-6-PIN-BEFORE-FIRST-RUN` to the real lowercase-hex digest."*

The prerequisite also names the placeholder: *"shipped by `repo-rework` Session 3 with the placeholder SHA `PENDING-SET-6-PIN-BEFORE-FIRST-RUN`; this set's first session pins that placeholder to a real value."*

The step is correctly planned; the actual SHA is determined at execution time (appropriate for a scaffolding spec). ✅

### Criterion 7: Verbatim §5d Security-Boundary Paragraph

The access-code-gate spec's Maintenance Rules reproduce the paragraph and commit to byte-for-byte reproduction in `schemas/README.md`. Session 2, Step 1 says: *"Confirm the verbatim security-boundary paragraph text below matches the proposal byte-for-byte before pasting it into `schemas/README.md`."* Step 2 correctly names `rework-proposal.md` §5d as the canonical source.

Word-for-word content of the Maintenance Rules reproduction matches §5d, with one cosmetic line-wrap artifact (see Minor issue #2). ✅

### Criterion 8: Executability

All three specs' session plans are actionable step-by-step. Each step names the target file(s), the technique, and the verification gate. No step requires the future orchestrator to design a feature from scratch. Progress keys align with steps. Creates/Touches/Ends-with blocks are specific enough to serve as pre-/post-conditions. ✅

---

## Issues Found

**Minor #1 — Missing documentation step for contrast-validation expectation**
- **File:** `docs/session-sets/controls-and-branding-polish/spec.md`
- **Detail:** Proposal §5e says *"Document the contrast-validation expectation: any brand-supplied color combination must clear WCAG 2.1 AA against declared text colors."* The spec implements the runtime warning (Session 3, Steps 2–3) but does not plan a `schemas/README.md` update for the contrast-validation expectation. Session 2, Step 6 updates the README for `colors.secondary`/`colors.danger`, `footer`, and `favicon` but omits the contrast expectation; Session 3 does not touch the README at all. A future orchestrator could add a line during Session 3 without redesigning, but as written the documentation deliverable is absent from the plan.

**Minor #2 — Line-wrap artifact in verifier-reference paragraph**
- **File:** `docs/session-sets/access-code-gate/spec.md` (Maintenance Rules blockquote)
- **Detail:** The verbatim security-boundary paragraph in the Maintenance Rules wraps "developer-" / "tools" across two blockquote lines, which renders in standard Markdown as "developer- tools" (with a space) rather than "developer-tools". The actual `schemas/README.md` reproduction is correctly sourced from §5d per Session 2 Steps 1–2, so this does not affect the committed artifact — it is only a cosmetic discrepancy in the verifier-reference copy.

---

VERIFIED
