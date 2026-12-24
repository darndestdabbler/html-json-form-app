# PDF/A-2b Archival Upgrade — Design Stub

> **Status:** Design only. Not scheduled. Created 2026-05-18 by Session
> 3 of `repo-rework` per `docs/planning/rework-proposal.md` v2 §5f.
> **Audience:** A future contributor (human or AI orchestrator) who
> determines that the browser print-to-PDF path is no longer
> sufficient for a real consumer's regulated-archival requirements.

---

## Why this exists

The rework keeps PDF export simple in phase 1: a browser
`window.print()` button with a hardened print stylesheet. The
printed page carries a rendered footer with a deterministic JSON
state checksum computed via Web Crypto's `crypto.subtle.digest`.

This is good enough for most uses. It is **not** PDF/A-2b. A regulated
archival use case (healthcare retention, legal discovery, government
records) eventually requires true PDF/A — embedded fonts, color-space
declarations, no external resources, no encryption, and a conforming
document-information dictionary.

This document records the design *so that an upgrade is a configured
step, not a re-design.*

---

## Shape of the upgrade

A small Python companion CLI (e.g. `scripts/archive-form.py`) that:

1. Takes a saved `.form.json` file path as input.
2. Reads the file, parses it, runs the same
   `deterministicStringify(obj)` algorithm the renderer ships in
   set 4 (sorted keys, normalized whitespace, no insertion-order
   leakage).
3. Computes SHA-256 of that deterministic serialization (Python
   `hashlib.sha256`) so the resulting hex digest matches what the
   renderer printed in the in-browser footer.
4. Emits a PDF/A-2b file with the same rendered footer:
   `Form: <formTitle> | Renderer state checksum sha256:<hex> |
   Rendered <ISO 8601 UTC>`.
5. Records `archivedAt`, the CLI version, and the checksum in the
   PDF's document-information dictionary as machine-readable
   provenance.

An archivist who has the saved `.form.json` and the PDF can
independently recompute the checksum (with `hashlib.sha256` or any
SHA-256 implementation that consumes the same deterministic
serialization) and confirm the two match.

---

## Leading implementation candidate: WeasyPrint

`weasyprint` (Python, BSD-3-Clause) renders HTML+CSS to PDF and can
produce PDF/A with the right configuration. It is the leading
candidate because:

- It can reuse the renderer's `@media print` stylesheet directly,
  so the printed output matches what the browser produces.
- It supports `pdf_variant='pdf/a-2b'` in recent versions.
- It runs on CI without a browser.
- It is procurement-friendly: well-known, OSS, no telemetry, no
  paid tier.

Alternatives considered but not preferred:

- `reportlab` — strong typesetting but does not reuse the existing
  print stylesheet, which means re-authoring layout twice.
- `wkhtmltopdf` — abandoned upstream; not advisable for a new
  project.
- A Node/Puppeteer pipeline — drags in a browser dependency that
  the rest of the repo deliberately avoids.

---

## Determinism contract

The most important rule: the renderer (in-browser) and the CLI
(`hashlib.sha256` in Python) must serialize a given form state
**identically**. The renderer ships
`deterministicStringify(obj)` in set 4; the CLI must produce
byte-identical output. The serialization rules:

1. Object keys sorted ASCII-ascending. The renderer uses JavaScript's
   default `Array.prototype.sort()`, which compares strings by UTF-16
   code-unit order. For keys composed entirely of Basic-Multilingual-
   Plane characters (U+0000 – U+FFFF) this is identical to Unicode
   code-point order. Keys containing supplementary-plane characters
   (U+10000+) would sort by UTF-16 surrogate pairs in JavaScript and by
   code point in Python; the CLI must replicate the JavaScript order
   (or both ends must reject astral-plane keys) to preserve byte
   equality. Form keys are not expected to contain such characters.
2. No insignificant whitespace. Both ends emit JSON with no indenting
   and no inter-token spaces: the JavaScript renderer calls
   `JSON.stringify(value)` with no spacer argument; the Python CLI must
   call `json.dumps(d, separators=(',', ':'))` for the byte-identical
   output.
3. Numbers serialized as JSON (no `Infinity`, no `NaN`; reject the
   input if either appears).
4. Strings UTF-8, NFC-normalized.
5. `null` is preserved. `undefined` cannot appear in JSON; the renderer
   handles it the same way `JSON.stringify` does: top-level `undefined`
   is a serialization error; `undefined` at an object-value position is
   omitted from the output; `undefined` at an array-element position is
   serialized as `null`. The Python CLI never encounters `undefined`
   (Python has no equivalent), so its serialization is unaffected.

Set 4 ships unit tests for both ends; the CLI's test suite reuses
the same fixtures.

---

## Not in scope here

- A renderer-side button to invoke the CLI. The CLI runs out-of-
  band; the renderer's print button stays as the in-browser path.
- Signing the resulting PDF. PDF signatures live in the
  e-signature services pointed at by `docs/form-author-guide.md`.
- A GUI wrapper for the CLI. CLI only; integrators wrap as they
  need.

---

## Pre-conditions before this lands

1. Set 4 (`print-and-archive`) has shipped the in-renderer
   `deterministicStringify` helper plus unit tests for its
   determinism contract.
2. A real consumer has surfaced a regulated-archival requirement
   that browser-print PDFs do not satisfy. *Without this, the
   companion CLI is YAGNI.*

When both are true, schedule a new session set
(`pdf-a-cli` or similar) that implements the CLI against the
contract above.
