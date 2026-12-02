# Form Author Guide

> **Purpose:** Practical guidance for authors who produce `.form.json`
> files that the renderer in `renderer/index.html` will open. Intended
> audience: humans designing forms by hand and AI engines emitting
> `.form.json` from upstream sources. This guide will grow as more
> author-facing decisions accumulate across future session sets.

The renderer is intentionally narrow: it renders forms and captures
structured data. Anything it deliberately does not handle is listed
here with the recommended pattern.

---

## File attachments — naming convention, not inline upload

The renderer does not provide a `file` field type and does not
support inline file uploads. When a form needs to be accompanied by
attachments (photos, scanned documents, supplemental PDFs), instruct
the user to save those files alongside the saved `.form.json` using
the naming convention below:

```
<form-slug>-<fieldId>-<userInitials>.<ext>
```

- `form-slug` — short kebab-case identifier the author chose for the
  form. Recommend keeping it stable across versions; e.g.
  `intake-2026`.
- `fieldId` — the `fieldId` that the attachment relates to, taken from
  the form schema. Using the schema's `fieldId` keeps the convention
  parseable by downstream tooling.
- `userInitials` — short identifier for the user the attachment
  belongs to. Initials are sufficient for small workgroups; substitute
  a longer identifier (employee ID, short SSO username) if collisions
  are likely.
- `<ext>` — the natural file extension (`.pdf`, `.jpg`, `.png`, ...).

Examples:

- `intake-2026-photo-id-jd.jpg` — front-of-license scan for
  fieldId `photo-id`, user JD.
- `expense-2026-Q1-receipt-eb.pdf` — receipt for fieldId
  `receipt`, user EB.

The form author should call out this convention in the form's
`formDescription` or in a `label`-type field at the top of the
relevant section so users know where to put their attachments and
how to name them. The renderer does not validate file presence;
downstream archival or review tooling can match attachments to
`.form.json` records by parsing the filename pattern.

**Why no inline upload?** A single-file HTML renderer cannot durably
persist binary attachments to disk without a server, and a base64
blob inside `.form.json` bloats the file in ways that hurt review,
print, and archival. The naming convention sidesteps this without
sacrificing the audit trail.

---

## Signatures — point users at an external service

The renderer does not provide a `signature` field type and will not
in the foreseeable future. A drawn-line SVG inside a `.form.json`
is signature theater, not a binding signature, and shipping it would
invite that misuse.

When a form requires a binding signature, instruct the user to use
an established e-signature service for the signing step and to
attach the signed PDF using the file-attachment naming convention
above. Established services suitable for most needs:

- **DocuSign** (`https://www.docusign.com/`) — broad legal
  acceptance, well-known to reviewers.
- **An online notary** (a regulated e-notarization service in the
  user's jurisdiction) — required when notarization is the
  binding step.

The form's `formDescription` or a `label`-type field should name
the chosen service and link directly to where the user can sign
the relevant document. The renderer captures the rest of the
structured data; the signing step lives where signatures legally
belong.

---

## What this guide will cover later

Future session sets will add author-facing guidance for:

- Authoring sanitized AI-emitted question HTML (set 6 will land
  the `questionHtml` per-field property and the `html-block` field
  type, both gated behind an inlined DOMPurify sanitizer).
- Brand-color contrast and footer/favicon authoring (set 7).
- The access-code gate's hashed-secret schema block, including
  the explicit security boundary statement (set 5).
- Print-to-PDF expectations: page-break behavior, rendered-footer
  provenance, and the optional "Export for archive" two-step flow
  (set 4).

This guide is intentionally short today. Add to it when a new
author-facing decision lands; do not let it become a graveyard of
deferred features.
