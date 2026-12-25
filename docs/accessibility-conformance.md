# Accessibility conformance record — WCAG 2.1 Level AA

This record says, for each of the 50 Level A and AA success criteria of
WCAG 2.1, whether it applies to the renderer (`renderer/index.html`),
how the renderer meets it, and what shows that it does. "What shows it"
names a Playwright test exactly as its title appears in `tests/` (a title
with `${...}` in it runs once per sample, viewport or case), or says
**manual** when only a person can judge it; every manual row has an item
in the [manual checklist](#manual-checklist) below.

The automated part runs on every sample in `renderer/samples/`, read from
the directory, so a new sample is held to the same checks without editing
a spec. axe-core runs with the `wcag2a`, `wcag2aa`, `wcag21a` and
`wcag21aa` tags, and both violations and "incomplete" (cannot decide)
results fail the gate. The one sample allowed to fail is
`contrast-failing.form.json`, and only on `color-contrast`, because it
exists to show the brand-contrast warning.

Every automated row is proved in three engines: Chromium (for Chrome and
Edge), Firefox and WebKit. WebKit is Safari's engine, not Safari itself
(on CI it is the Linux build), so the manual checklist adds a pass in real
Safari. One difference is asserted rather than hidden: WebKit leaves links
off Tab, as Safari does by default, so there the keyboard walk holds each
link to staying in the tab order and every other control to the full walk;
reaching links with Option+Tab is checked in real Safari.

Scope: the renderer and the forms it draws. What a form's author writes
(labels, question HTML, brand colours, which fields set `autocomplete`)
is the author's; the [author's part](#what-an-author-is-responsible-for)
lists each and the warning that tells them when the renderer can tell.

## Success criteria

| SC | Name | Level | Applies | How the renderer meets it | What shows it |
| --- | --- | --- | --- | --- | --- |
| 1.1.1 | Non-text content | A | Yes | Renderer icons are text or hidden from assistive technology; the logo takes `branding.logoAlt`, which the schema requires whenever `logoUrl` is set; an authored image with no `alt` is warned about at load. Every image in a `walkthrough` has an `alt`, which the schema requires and does not let be empty; an image that is refused or fails to load shows its `alt` as text. A recording's poster has an `alt` too. | `axe-core scan: ${sampleName}`; `collectAuthoredHtmlWarnings: image without alt, link without text, h4 before h3`; `shows the label, then every step in order with its number, title, image and caption`; `an image that fails to load shows its alt and a message, and the form still works`; `refuses an empty title or alt, and a sha256 that is not 64 lower case hexadecimal digits` |
| 1.2.1 | Audio-only and video-only (prerecorded) | A | Yes | The only media a form can show is a screen recording that is a step of a `walkthrough`. Its `description`, which the schema requires and does not let be empty, says in text what happens in it, and always shows under it, in the page, in the slide show and in print. In authored HTML the sanitizer strips `audio`, `video`, `iframe`, `object` and `embed`. Whether the description says what happens is the author's: manual. | `a recording shows its poster with a play mark, its description and no player`; `that is refused or fails to load has its poster, its description and a message`; `refuses a video missing its src, contentType, description or poster, and captions missing theirs`; `disallowed tags are stripped while surrounding text is preserved`; manual |
| 1.2.2 | Captions (prerecorded) | A | Yes | A recording may name a WebVTT file as its `captions`, which the player shows from the start, or in Safari as the person's caption settings say; its own menu turns them on and off. A recording with speech needs them, and giving them is the author's. | `has a captions track where the form names one, and none for a refused address`; manual |
| 1.2.3 | Audio description or media alternative (prerecorded) | A | Yes | The `description` is the media alternative (see 1.2.1). For a recording with speech it also has to give what is said, which is the author's. | `a recording shows its poster with a play mark, its description and no player`; manual |
| 1.2.4 | Captions (live) | AA | No: a recording is a file, never live. | — | `disallowed tags are stripped while surrounding text is preserved` |
| 1.2.5 | Audio description (prerecorded) | AA | Yes | It asks nothing of a recording with no sound. In one with speech, what is said has to cover what is shown, which is the author's. | manual |
| 1.3.1 | Info and relationships | A | Yes | Native labels, `fieldset`/`legend` and radio groups, real headings, `header`/`aside`/`main` landmarks, tab roles on tabbed sections, tables only from authored table markup; an authored `h4` with no `h3` before it is warned about. A `walkthrough` is an ordered list named by its field label. | `axe-core scan: ${sampleName}`; `shows the label, then every step in order with its number, title, image and caption`; `axe-core state: each tab of a tabbed section`; `collectAuthoredHtmlWarnings: image without alt, link without text, h4 before h3` |
| 1.3.2 | Meaningful sequence | A | Yes | The DOM order is the reading order; no CSS reorders content. Tab order follows document order. The steps of a `walkthrough` are numbered in words and follow the order of the file. Whether the order makes sense is also a judgment: manual. | `shows the label, then every step in order with its number, title, image and caption`; `keyboard: Tab from the top reaches and leaves every control in document order — ${sample}`; manual |
| 1.3.3 | Sensory characteristics | A | Yes | The renderer's instructions name controls by their text ("Add Row", "Mark Feedback as Complete"), not by shape, place or colour. Authored instructions are the author's. | manual |
| 1.3.4 | Orientation | AA | Yes | No orientation lock; the layout reflows for portrait widths down to 320 px. | `reflow at ${width}px: ${sample}` |
| 1.3.5 | Identify input purpose | AA | Yes | A text, email or phone field may set `autocomplete` in the form file; the schema accepts only HTML autofill token lists, and the renderer puts it on the control, in every repeating row too. Choosing it is the author's (see the author's part). | `input purpose: every field with autocomplete renders it on its control — ${sample}`; `accepts HTML autofill token lists and refuses anything else as autocomplete` |
| 1.4.1 | Use of colour | A | Yes | Errors are text tied to their field; required fields carry an asterisk and `required`; warnings and counts are words and numbers. Whether colour is ever the only cue is a judgment: manual. | manual |
| 1.4.2 | Audio control | A | Yes | Nothing makes a sound by itself: a recording in a `walkthrough` starts only when the person plays it, has the browser's own pause and volume controls, and is paused when the person leaves its step or closes the slide show. The sanitizer strips media from authored HTML. | `has the browser's controls, does not start by itself, plays, and is paused on leaving the step`; `disallowed tags are stripped while surrounding text is preserved` |
| 1.4.3 | Contrast (minimum) | AA | Yes | The renderer's palette clears 4.5:1 (3:1 for large text) on every sample; no gradient sits under text, so axe can decide every element. Authored HTML cannot set colour. Brand colours that fail are warned about at load, non-blocking. | `axe-core scan: ${sampleName}`; `collectContrastWarnings: skips when colors missing, flags failing pairs, passes good pairs`; `validation summary surfaces non-blocking brand-contrast warnings` |
| 1.4.4 | Resize text | AA | Yes | Sizes are in relative units and the layout reflows; 640 px wide is a 1280 px window at 200%. The page at 200% browser zoom is also checked by hand. | `reflow at ${width}px: ${sample}`; manual |
| 1.4.5 | Images of text | AA | Yes | The renderer draws no images of text. A logo is exempt. An authored image of text is the author's; a screenshot or mockup in a `walkthrough` is essential to what it shows, and its `alt` says it in text. | manual |
| 1.4.10 | Reflow | AA | Yes | At 320 px wide nothing scrolls sideways and no control is cut off; the top bar wraps and navigation becomes a Jump to Section control. A `walkthrough` image shrinks to the width of its step. | `reflow at ${width}px: ${sample}`; `an image wider than the form is drawn no wider than its step`; `axe-core state: the narrow layout with Jump to Section open` |
| 1.4.11 | Non-text contrast | AA | Yes | Every input, select and editor border, in every tab, at load and with errors showing (and in the AI-suggested state), and every focus ring clear 3:1 against what is behind them, on brand surfaces too (the top-bar ring switches to black or white). Native checkboxes and radios are drawn by the browser, unrestyled, and so exempt. | `focus indicator and input boundary >= 3:1 on every kind of control at ${viewport.width}px — ${sampleName}`; `input boundary >= 3:1 on every input in its error and AI-suggested states`; `input boundary check reaches inputs on a later tab (guard)` |
| 1.4.12 | Text spacing | AA | Yes | With line height 1.5, paragraph spacing 2em, letter spacing 0.12em and word spacing 0.16em applied to everything, no text is clipped or overlaps and no control is cut off. | `text spacing: ${sample}` |
| 1.4.13 | Content on hover or focus | AA | Yes | The renderer shows no content of its own on hover or focus; the Add Row and Remove Row hints are native `title` tooltips, which the browser controls. | manual |
| 2.1.1 | Keyboard | A | Yes | Every visible, enabled control is reached by Tab and works from the keyboard, including the rich-text editor, tabs, follow-up buttons and the access-code gate. The slide show of a `walkthrough` opens, moves, plays, fills the screen and closes from the keyboard. | `keyboard: Tab from the top reaches and leaves every control in document order — ${sample}`; `Left, Right, Home and End move it, stop at either end, and Escape closes it`; `focus moves in, never reaches the page behind, and returns to what opened it`; `No change needed and Reopen work from the keyboard` |
| 2.1.2 | No keyboard trap | A | Yes | Tab leaves every control, the rich-text editor included (Tab is not captured there). The open slide show keeps focus off the page it covers, as a modal dialog does, and Escape or Close always leaves it. | `keyboard: Tab from the top reaches and leaves every control in document order — ${sample}`; `focus moves in, never reaches the page behind, and returns to what opened it` |
| 2.1.4 | Character key shortcuts | A | Yes | No single-character shortcuts: the editor's bold and italic need Ctrl or Cmd, and Esc in the access-code input acts only while it has focus. | manual |
| 2.2.1 | Timing adjustable | A | No: nothing has a time limit. The save toast fades, but it reports what the save state already shows and asks for nothing. | — | manual |
| 2.2.2 | Pause, stop, hide | A | Yes | Nothing moves, blinks or updates on its own; transitions last at most 220 ms, and authored HTML cannot animate. The slide show plays only after a person presses Play: the same button then says Pause, any move by button or key pauses it too, and it stops at a recording and at the last step. A recording never starts by itself. With reduced motion asked for, steps change with no fade. | `never starts by itself; moves on, says it is playing, and stops at the last step`; `is paused by Pause, Previous, Next, each key and Close`; `Play stops at it until the person moves on`; `a step fades in, and does not for a person who asks for reduced motion`; manual |
| 2.3.1 | Three flashes or below threshold | A | Yes | The renderer draws nothing that flashes. What a recording in a `walkthrough` shows is the author's. | manual |
| 2.4.1 | Bypass blocks | A | Yes | `header`, a labelled navigation `aside` and `main` landmarks, section headings, and a navigation pane (Jump to Section when narrow) that moves straight to any section. | `axe-core scan: ${sampleName}`; `Responsive jump control reaches the requested section on narrow screens` |
| 2.4.2 | Page titled | A | Yes | "Form App" before a form is open, then "<form title> \| Form App". | `axe-core scan: ${sampleName}`; `axe-core state: the welcome page before a form is opened` |
| 2.4.3 | Focus order | A | Yes | Tab follows document order; after an unlock, focus moves to the first revealed section; a pre-fill issue moves focus to its field. Opening the slide show moves focus to its Next button, and closing it returns focus to the control that opened it. | `keyboard: Tab from the top reaches and leaves every control in document order — ${sample}`; `focus moves in, never reaches the page behind, and returns to what opened it`; `After unlock, keyboard focus moves to the first revealed section heading`; `Clicking an issue moves keyboard focus to the offending field` |
| 2.4.4 | Link purpose (in context) | A | Yes | The renderer's own links have text; an authored link with no text (or no image `alt`) is warned about at load. | `axe-core scan: ${sampleName}`; `collectAuthoredHtmlWarnings: image without alt, link without text, h4 before h3` |
| 2.4.5 | Multiple ways | AA | No: the renderer is one page, not a set of pages. | — | manual |
| 2.4.6 | Headings and labels | AA | Yes | The renderer's own headings and button names describe what they head or do. Section titles and field labels are the author's words; the schema requires every field to have a label. | manual |
| 2.4.7 | Focus visible | AA | Yes | Every kind of control has a visible focus ring of at least 3:1, at desktop and narrow widths. | `focus indicator and input boundary >= 3:1 on every kind of control at ${viewport.width}px — ${sampleName}`; `focus indicator >= 3:1 contrast for the navigation filter and the follow-up callout (follow-up-review)` |
| 2.5.1 | Pointer gestures | A | No: nothing needs a multipoint or path gesture; everything is a single click or tap. | — | manual |
| 2.5.2 | Pointer cancellation | A | Yes | Actions run on `click` (the up-event) from native buttons, so moving off a button before releasing cancels. | manual |
| 2.5.3 | Label in name | A | Yes | Where a control has a hidden name, it contains the text a person sees (the pre-fill badge, navigation entries with counts, fields with HTML questions). | `label in name: an aria-label contains the visible label's text — ${sample}` |
| 2.5.4 | Motion actuation | A | No: nothing responds to device motion. | — | manual |
| 3.1.1 | Language of page | A | Yes | `<html lang="en">`. The form file cannot yet say its language, so a form written in another language is announced as English: a known gap (see the author's part). | `axe-core scan: ${sampleName}` |
| 3.1.2 | Language of parts | AA | Yes | The renderer's own text is all English. Authored HTML cannot carry `lang` (the sanitizer strips it), so a passage in another language cannot be marked: a known gap. | manual |
| 3.2.1 | On focus | A | Yes | Focusing a control never changes context; Tab walks the page in document order without anything opening or moving. | `keyboard: Tab from the top reaches and leaves every control in document order — ${sample}` |
| 3.2.2 | On input | A | Yes | Typing or choosing a value never submits or navigates. Fields shown or hidden by rules appear in place. The one control that moves on change is the narrow-layout Jump to Section select, whose name says it jumps; that it behaves acceptably with the keyboard is checked by hand. | `axe-core state: the narrow layout with Jump to Section open`; manual |
| 3.2.3 | Consistent navigation | AA | Yes | The top bar, navigation pane and summary sit in the same place and order for every form. | `Desktop navigation pane stays anchored while the form canvas scrolls`; manual |
| 3.2.4 | Consistent identification | AA | Yes | The same function has the same name everywhere (Add Row, Remove Row, Accept, No change needed, Reopen). | manual |
| 3.3.1 | Error identification | A | Yes | Each error is text under its field, linked by `aria-describedby`, and the field is marked `aria-invalid`; the summary counts them. | `errors: each shown error marks its control invalid and describes it, in a status summary — ${sample}`; `errors: a form with errors to show shows them through the controls (branded-contact)` |
| 3.3.2 | Labels or instructions | A | Yes | Every control has a visible label; required fields are marked. The wording is the author's. | `axe-core scan: ${sampleName}`; manual |
| 3.3.3 | Error suggestion | AA | Yes | Error messages say what is expected (the format, the limit, the field it must match), not only that the value is wrong. | `errors: each shown error marks its control invalid and describes it, in a status summary — ${sample}`; `evaluateCrossFieldEquals covers equal, unequal, empties, and coercion` |
| 3.3.4 | Error prevention (legal, financial, data) | AA | Yes, where a form records a legal or financial commitment. | The renderer submits nothing to a server: it writes a file the person keeps. Mark Feedback as Complete is blocked while errors, required fields or AI-suggested values remain, and a completed form can be reopened, changed and saved again. | `Mark Feedback as Complete is blocked while any flag remains, after partial accept`; `Validation summary adopts the submitted state when a clean submitted form re-opens` |
| 4.1.1 | Parsing | A | Yes (the 2023 errata treat it as always met for HTML) | The page is built through the DOM, never from concatenated markup with duplicate ids; axe's duplicate-id checks run on every sample. | `axe-core scan: ${sampleName}` |
| 4.1.2 | Name, role, value | A | Yes | Native controls throughout; every field is named by its label or its question (a question with no text falls back to the label, with a warning); the rich-text editor is `role="textbox"` named by its label; tabs use `tablist`/`tab`; groups and radio groups are named; state (`aria-invalid`, `aria-selected`) is kept current. | `axe-core scan: ${sampleName}`; `axe-core state: each tab of a tabbed section`; `axe-core state: a repeating section after Add Row` |
| 4.1.3 | Status messages | AA | Yes | The validation summary is a status region, and the save toast is `role="status"` with `aria-live="polite"`; neither takes focus. In the slide show, the step's number and title are a polite live region, so each change of step is announced. | `errors: each shown error marks its control invalid and describes it, in a status summary — ${sample}`; `axe-core state: a form marked complete`; `the step's number and title are a polite live region, read whole` |

## What an author is responsible for

The renderer cannot repair what an author writes. These are the author's,
with what tells them when something is wrong. Warnings appear at load,
never block saving or completing a form, and are listed in the issues
panel and the validation summary.

| What the author controls | Criterion | What tells them |
| --- | --- | --- |
| Brand colours (`branding.colors`) | 1.4.3 | A "Brand contrast" warning for each pair below 4.5:1, with the measured ratio. |
| An image in question HTML, an html-block or the footer | 1.1.1 | An "Authored content" warning when an image has no `alt`. Use `alt=""` only for a decorative image. |
| The `alt` of each `walkthrough` image | 1.1.1, 1.4.5 | Schema validation: `alt` is required and not empty. Whether it says what the image shows, including the text in a screenshot that matters, is checked by hand. |
| The `description` of each `walkthrough` recording | 1.2.1, 1.2.3 | Schema validation: `description` is required and not empty. Whether it says what happens in the recording, and what is said in it, is checked by hand. |
| `captions` for a recording with speech, and speech that covers what is shown | 1.2.2, 1.2.5 | No warning: the renderer cannot tell whether a recording has sound. |
| A recording that flashes | 2.3.1 | No warning: checked by hand. |
| A link in authored HTML | 2.4.4 | An "Authored content" warning when a link has no text (or holds no image with `alt`). |
| Headings in authored HTML | 1.3.1 | An "Authored content" warning when an `h4` has no `h3` before it in the same block. |
| A field's question HTML (`questionHtml`) | 4.1.2, 2.4.6 | An "Authored content" warning when it has no text; the renderer shows the `fieldLabel` in its place so the field keeps a name. |
| The logo's alt text (`branding.logoAlt`) | 1.1.1 | Schema validation: `logoAlt` is required whenever `logoUrl` is set. Whether the text describes the logo is checked by hand. |
| Field labels, section titles and question wording | 2.4.6, 3.3.2, 1.3.3 | Schema validation: every field needs a non-empty `fieldLabel`. Whether the words describe the field, and whether instructions rely on shape or place, no warning can tell: checked by hand. |
| `autocomplete` on fields that ask about the person filling the form in | 1.3.5 | Schema validation refuses a value that is not an HTML autofill token list (such as `"phone"` for `"tel"`). Which fields ask about the person rather than someone else, no warning can tell. See `docs/form-author-guide.md`. |
| Images of text in authored HTML | 1.4.5 | No warning: checked by hand. |
| The language of the form | 3.1.1, 3.1.2 | No warning, and no way yet to say it: the page is marked English. Write forms in English until the schema can carry a language. |

What the sanitizer already rules out of authored HTML, so no author can
break it there: colour
and inline style (1.4.1, 1.4.3), scripts, media, autoplay and animation
(1.2.x, 1.4.2, 2.2.2), form controls, ARIA, `role` and `tabindex`
(4.1.2, 2.4.3), new-window targets (3.2.x), and headings other than `h3`
and `h4`.

## Manual checklist

Run these before signing off a release, on the current `renderer/index.html`,
and record the result in the sign-off table. Each covers the rows marked
manual above.

1. **Screen reader pass.** With NVDA and Firefox or Chrome on Windows (or
   VoiceOver and Safari on macOS), open `employee-onboarding.form.json`
   and complete it from open to Mark Feedback as Complete using only the
   keyboard and the screen reader:
   - every field is announced with its label, its type and whether it is
     required (1.3.1, 3.3.2, 4.1.2);
   - the tabs announce as tabs, with the selected one said (4.1.2);
   - leaving a required field empty announces its error, and the
     validation summary's change is announced without moving focus
     (3.3.1, 4.1.3);
   - saving announces the save toast (4.1.3);
   - the reading order makes sense from top to bottom (1.3.2);
   - then, in `walkthrough.form.json`, open the slide show from a step's
     image and from a **See step** button: it announces as a dialog with
     the step's number and title, each move by button, key or Play
     announces the new step once, the image's `alt` and the caption can be
     read, and closing it returns to the control that opened it (2.1.1,
     2.1.2, 2.2.2, 2.4.3, 4.1.3). At the step that is a recording, the
     player announces its name, can be played and paused from the keyboard,
     and its description can be read (1.2.1, 1.4.2, 2.1.1).
2. **200% zoom.** In Chrome at a 1280 px wide window, zoom to 200% on
   `branded-contact.form.json` and `expense-report.form.json`: all text
   is readable, nothing overlaps or is cut off, and nothing needs a
   sideways scroll (1.4.4).
3. **Colour is never the only cue.** In a greyscale view (DevTools →
   Rendering → Emulate vision deficiencies → Achromatopsia) on
   `broken-prefill.form.json` and `follow-up-review.form.json`: errors,
   required fields, AI-suggested fields, follow-ups and warnings are each
   still told apart by text or shape (1.4.1).
4. **Meaningful sequence, headings and labels.** For each sample, read the
   form top to bottom: the order makes sense, headings say what follows
   them, labels say what goes in the field, and instructions do not rely
   on shape, size, place or sound (1.3.2, 1.3.3, 2.4.6, 3.3.2).
5. **Consistent navigation and identification.** Open three samples in
   turn: the top bar, navigation and summary keep their place and order,
   and the same function has the same name in each (3.2.3, 3.2.4).
6. **Jump to Section with the keyboard.** At 430 px wide on
   `follow-up-review.form.json`, focus Jump to Section and move through
   its options with the arrow keys: confirm whether focus jumps on each
   arrow press, and record it; a jump per press is a 3.2.2 finding to
   fix (3.2.2).
7. **Nothing on hover, no shortcuts, no gestures.** Hover and focus each
   control in `richtext-and-repeating.form.json`: nothing appears but the
   browser's own `title` tooltip; no single key does anything outside a
   text box; every action is a single click or tap and cancels if the
   pointer is moved off before release (1.4.13, 2.1.4, 2.5.1, 2.5.2,
   2.5.4).
8. **Nothing timed, moving or flashing; one page.** Confirm no time limit,
   no moving or flashing content and no second page has been added; the
   slide show in `walkthrough.form.json` moves only after Play is pressed,
   its recording plays only when played, and nothing in the recording flashes
   (2.2.1, 2.2.2, 2.3.1, 2.4.5).
9. **Images of text and language.** Confirm the samples carry no images
   of text other than the screenshots in `walkthrough.form.json`, that the
   `alt` of each screenshot says what it shows, and that the samples are
   written in English (1.1.1, 1.4.5, 3.1.2).
10. **Real Safari with VoiceOver.** On a Mac with current Safari, or an
    iPhone with Safari, turn VoiceOver on and use the hosted renderer:
    - open `employee-onboarding.form.json` with **Open** (a file picker in
      Safari) and complete it to Mark Feedback as Complete: every field is
      announced with its label, type and whether it is required, the tabs
      announce as tabs, and errors and the validation summary are
      announced (1.3.1, 3.3.1, 4.1.2, 4.1.3);
    - on a Mac, the links in `ai-question-html.form.json` and
      `branded-footer-favicon.form.json` are reached with Option+Tab and
      announced as links; on an iPhone, swiping reaches every control and
      link (2.1.1, 2.4.4);
    - **Save** downloads a file that, opened again, shows the answers.

## Sign-off

Record last revised 2026-12-25. Each release adds a row once the automated
suite passes and the manual checklist has been run. The real Safari pass
(item 10) needs a Mac or an iPhone, and may be run by another person, so
each release signs it in its own row of the second table.

| Date | Renderer version or commit | Reviewer | Automated suite (Chromium, Firefox, WebKit) | Manual checklist (items passed) | Findings and follow-ups |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

Real Safari pass (item 10):

| Date | Renderer version or commit | Reviewer | Device, Safari and OS version | Passed | Findings and follow-ups |
| --- | --- | --- | --- | --- | --- |
| | | | | | |
