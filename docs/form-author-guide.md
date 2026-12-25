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

## Calling text out in authored HTML

Authored HTML (`questionHtml`, `html-block`, `branding.footer.html`)
cannot carry inline `style` attributes: the sanitizer strips them.
Use these instead. Each is named for what it means, so a later
restyle of the renderer breaks no form.

| To show | Write |
| --- | --- |
| Highlighted text | `Due <mark>within 45 days</mark>.` |
| Removed text | `<del>30 days</del>` |
| Added text | `<ins>45 days</ins>` |
| A change (removed, then added) | `Changed: <del>30 days</del> <ins>45 days</ins>` |
| Important text | `<span class="important">Report every household member.</span>` |
| Secondary text | `<p class="muted">Rules are updated each January.</p>` |

`<strong>`, `<em>`, `<code>` and `<pre>` work as before. Every other
class the renderer uses, such as `required-badge`, is internal and may
change without notice; do not borrow one to get a look.

`<del>` and `<ins>` are not announced by screen readers by default,
so where the difference matters, say it in words too — "Changed:
<del>30 days</del> <ins>45 days</ins>" rather than the two tags
alone. Likewise `important` is bold as well as coloured, but the
words themselves should carry the urgency.

`renderer/samples/ai-question-html.form.json` shows all of these.

---

## Showing a workflow step by step

When you need someone to say whether a workflow is right, show it to them
with a `walkthrough` field: mockups before the work starts, or screenshots
once it is done. Each step has a title, an image or a screen recording and,
if you want one, a caption. The renderer numbers the steps and prints all of them, and the
person can look through them in a slide show. Ask your questions in the
fields after it.

- **Say what each image shows** in its `alt`: the screen, what is filled
  in, and what has changed since the last step. Someone who cannot see the
  image answers from this text, so it is required. "Screenshot 2" is not
  enough.
- **Choose an address that works where the form is opened.** An image may
  have an `https:` address, a `data:` address (the image is inside the
  form file; PNG, JPEG, GIF or WebP), or an address relative to the
  renderer's page. The renderer cannot read images saved in the same
  folder as the form, so a form you send by email or share as a file
  needs `data:` or `https:`.
- **Keep the pictures small.** A `data:` image makes the form file about a
  third larger than the image itself.
- **Write titles and captions as plain text.** Markup is shown as typed.
- **Ask about one step at a time where you can.** Give the question an
  `aboutStep` with the walkthrough's `fieldId` and the step's `stepId`, and
  a button beside it names the step and opens the slide show there. If the
  button is missing, one of the two is misspelled, or the walkthrough is
  hidden.

If an image cannot be loaded, the person sees its `alt` and a message in
its place.

### When a step is a recording

Use a screen recording where a picture cannot show the point: something
that moves, or an order of clicks. Give the step a `video` in place of its
`image`. The page shows a still picture, the `poster`, and the person plays
the recording in the slide show.

- **Host the recording.** It is an MP4 or WebM file at an `https:` address,
  or at one relative to the renderer's page. It is never inside the form
  file, so the person needs to be online to play it.
- **Write the `description` for someone who will never see it play.** Say
  what happens, in order: "1. The manager chooses Approved. 2. A message
  says the report is saved." Someone who cannot see the recording, or who
  has the form on paper or offline, answers from this text alone. It is
  required, and it always shows under the recording.
- **Keep it short, and leave the sound out if you can.** A recording with
  speech needs `captions`, a WebVTT file and its language, for people who
  cannot hear it. If the captions are on another site than the renderer,
  both files need a server that allows other sites to read them (CORS).
- **Avoid anything that flashes** more than three times in a second.
- **A recording on a video site does not play in the form.** Write its
  address in a caption instead.

If a recording cannot be loaded, the person sees its poster, its
description and a message.

`renderer/samples/walkthrough.form.json` is a working example, and
`schemas/README.md` lists every property.

---

## Asking for a follow-up

When a form comes back and an answer needs another look, add a
`followUp` to that field and hand the form back. Write the `note` as
plain text saying what you need; leave `addressed` out — the renderer
writes it.

```json
{
  "fieldId": "insurance-notes",
  "fieldLabel": "Liability Insurance",
  "fieldType": "textarea",
  "value": "",
  "followUp": {
    "note": "Leave this blank only if you carry no liability insurance; otherwise give the carrier and the policy limit."
  }
}
```

The person sees "Follow-up:" and your note on the field. Editing the
answer, or clicking **No change needed**, marks it addressed; the saved
file then carries `"addressed": true`.

Use `followUp` or `requiresHumanReview` according to what you are
asking:

- **`requiresHumanReview`** — you filled the value in and the person
  must confirm it. It needs a value, carries no reason, and blocks
  **Mark Feedback as Complete** until it is confirmed.
- **`followUp`** — you want the person to revisit the field, and you
  say why. It may sit on a blank field, never blocks completion, and
  stays in the saved file so you can see what was left open.

`renderer/samples/follow-up-review.form.json` shows both.

---

## Keeping a form accessible

The renderer meets WCAG 2.1 Level AA for what it draws; the record is
[`accessibility-conformance.md`](accessibility-conformance.md). What you
write is yours. Where the renderer can tell something is wrong, it warns
at load, in the issues panel and the validation summary, without
blocking the form.

**`autocomplete` — only for the person filling in.** A `text`, `email` or
`phone` field may set `autocomplete` to an HTML autofill token
(`"name"`, `"given-name"`, `"family-name"`, `"email"`, `"tel"`, …), so the
browser can fill it in (WCAG 1.3.5). Set it only when the field asks the
person filling the form in about themselves. "Your email" gets
`"email"`; "Your manager's email" gets nothing, or the browser offers the
person's own address. Nothing warns about this: it is your call. The
schema does refuse a value that is not an autofill token: a phone field
takes `"tel"`, not `"phone"`.

**What you are responsible for, and what tells you:**

- **Brand colours** (1.4.3): a "Brand contrast" warning for each pair
  below 4.5:1, with the measured ratio.
- **Images in authored HTML** (1.1.1): an "Authored content" warning for
  an image with no `alt`. Use `alt=""` only for a decorative image.
- **Links in authored HTML** (2.4.4): an "Authored content" warning for a
  link with no text.
- **Headings in authored HTML** (1.3.1): an "Authored content" warning
  for an `h4` with no `h3` before it. Start with `h3`.
- **A field's question HTML** (4.1.2, 2.4.6): an "Authored content"
  warning when it has no text; the field's `fieldLabel` is shown in its
  place.
- **Logo alt text** (1.1.1): the schema requires `logoAlt` whenever
  `logoUrl` is set; make it say what the logo says.
- **Labels, section titles and instructions** (2.4.6, 3.3.2, 1.3.3): the
  schema requires a `fieldLabel`; no warning can tell whether it
  describes the field. Do not rely on shape, colour or position ("the
  green box", "the field on the right").
- **Images of text** (1.4.5): no warning; put text in text.
- **Language** (3.1.1, 3.1.2): no warning, and no way yet to say it. The
  page is marked English, so write forms in English.

The sanitizer already removes what could break the rest: colour and
inline style, scripts, media and animation, form controls, ARIA and
`tabindex`.

---

## What this guide will cover later

Future session sets will add author-facing guidance for:

- Footer and favicon authoring (set 7).
- The access-code gate's hashed-secret schema block, including
  the explicit security boundary statement (set 5).
- Print-to-PDF expectations (browser print, Ctrl+P): page-break
  behavior and rendered-footer provenance (set 4).

This guide is intentionally short today. Add to it when a new
author-facing decision lands; do not let it become a graveyard of
deferred features.
