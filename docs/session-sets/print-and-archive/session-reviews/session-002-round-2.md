**VERIFIED**

The two prior findings are withdrawn in light of the reshaped context:

1. **On-disk format vs. checksum:** The archival contract hashes the *parsed-then-canonicalized* value, not the file bytes. Pretty-printed JSON on disk and compact canonical JSON both parse to the same value, producing identical SHA-256 digests. Writing `JSON.stringify(outboundData, null, 2)` to disk is correct and consistent with every other `.form.json` in the repo.

2. **U+2026 ellipsis in toast:** The file is UTF-8 (`<meta charset="utf-8">`), the string flows through `textContent` (safe, encoding-aware DOM API), and the renderer already uses non-ASCII codepoints elsewhere (e.g., U+2014 em-dash in footer placeholders). No mojibake risk.

Re-evaluation of the full diff confirms:

- **Metadata-mutation rule** is correctly enforced: `exportForArchive` is the only path that writes `archivedAt`; `saveForm` and `handlePrintClick` never touch it. Tests explicitly assert the negative cases for both plain Save and plain Print.
- **`persistFormJson` extraction** is a clean refactor — no behavior change in `saveForm`, reused cleanly by `exportForArchive`.
- **`exportForArchive` sequencing** is correct: timestamp captured at click → shallow copy with `archivedAt` → serialize → persist → commit to in-memory state → refresh footer (so checksum includes `archivedAt`) → `window.print()`. Failure before persist commits nothing to state.
- **Dialog accessibility** is sound: native `<dialog>` with `showModal()`, `aria-labelledby`/`aria-describedby`, `aria-haspopup="dialog"` + `aria-controls` on the trigger button, hidden in `@media print`.
- **Schema addition** (`archivedAt` as optional `dateTimeOrEmpty`) is additive; existing samples load unchanged.
- **JSDoc** on `deterministicStringify` correctly references the design stub and documents the full determinism contract.
- **README and schemas/README** accurately describe the archival flow, mutation rule, and deferred PDF/A path.
- **Test coverage** (9 new tests, 78 total passing) covers button gating, ARIA relationships, dialog lifecycle, cancel-no-op, confirm-writes-timestamp, confirm-triggers-print, and both negative mutation cases.