# Session plan

> **Purpose:** the numbered sessions this repository runs, in order. The
> first two set the work up; everything after them is the work.
> **Workflow:** Full

---

## Sessions

### Session 1: Author or import the change plan

1. Register.
2. The brief is the prompt this session was started with, or
   `docs/planning/brief.md`: what is to change in this repository and
   why -- the defects, the features or the upgrades wanted, and what is
   out of scope. With neither, ask the person who started the session
   for it and write their answer to that path before any work. The
   plan's substance is theirs: do not search neighbouring directories
   for one, and do not draft one from the code.
3. This repository already holds code, and
   `dabbler.yaml` says `posture: maintenance`. Read it before planning --
   its projects, their target frameworks or JDKs, their project formats,
   their build tools, their test frameworks and their folders -- and take
   all of them as the plan's givens. Do not ask how production is split,
   and do not propose new boundaries between projects. Then create — or
   import — `docs/planning/solution-plan.md`, short: one paragraph on the
   repository as found, and one section per change, saying what changes,
   in which project, and how it is shown to work. A repository that
   already has `docs/planning/project-plan.md` amends that file instead.
4. Fit this framework's documents and suites to the projects that exist,
   and change nothing else: where `dabbler.yaml` declares no suite that
   runs the tests these projects have, say which session declares one.
   Restructuring, retargeting or reformatting a project is not a change
   this plan makes unless the person asks for it by name.

The framework then verifies the work cross-provider, runs the suites as
the run of record and closes the session. These are the framework's,
not steps to plan.

This session writes the plan and nothing else: it creates, edits or
deletes no code, project, build file, test, `dabbler.yaml` suite or
packaging.

**Creates:** `docs/planning/solution-plan.md`. A later revision is just
another plan session that amends the same file.

### Session 2: Break the change plan into numbered sessions

1. Register.
2. Read `docs/planning/solution-plan.md` (or `docs/planning/project-plan.md`
   where that is the file this repository keeps its plan in) and break
   each change into numbered sessions appended to this file, each of
   three to six work steps: one `### Session <N>: <title>` heading, and
   its steps as a top-level ordered list. Step 1 registers the session
   and the rest are the work: cross-provider verification, the run of
   record and the close are the framework's, never steps to plan. Never
   write a step that says "run the tests" without saying which run it
   means.
3. No session writes a skeleton, and none proposes restructuring,
   retargeting or reformatting a project: the projects stay as they are,
   and a step that adds a file to a non-SDK project lists it in that
   project's `.csproj`. A release is a session with no steps, headed
   `### Session <N>: Release <version> (release: <version>)`; propose its
   version -- patch, minor or major -- for the person to approve with
   the plan.

The framework then verifies the work cross-provider, runs the suites as
the run of record and closes the session. These are the framework's,
not steps to plan.

This session writes the plan and nothing else: it creates, edits or
deletes no code, project, build file, test, `dabbler.yaml` suite or
packaging.

**Creates:** the numbered session list the rest of this repository runs.

> Do NOT hand-author `sessions.json`. The first `session start`
> bootstraps it from this plan — state files are the writers' job.

### Session 3: Fit the suite and retire the old framework

Changes 1 and 2 of `docs/planning/solution-plan.md`. Change 1 is one
edit, and it has to land in the first work session, so it rides with
change 2.

1. Register.
2. In `dabbler.yaml`, fit the `node` suite to the Playwright specs:
   `test_roots: [tests]`, `test_glob: "*.spec.js"`, and `covers`
   narrowed to `renderer/`, `schemas/`, `tests/`,
   `playwright.config.js` and `package.json`. Keep `command: npm test`
   and `runs_whole: true`. Change nothing else in the file.
3. Delete `ai-router/`, `docs/ai-led-session-workflow.md` and
   `docs/session-sets/`. Git history keeps them.
4. Delete the per-session scripts from `scripts/`:
   `generate-change-log.py`, `log-session-2-steps.py`,
   `session3-changelog.py`, `session3-log-steps.py`,
   `session3-verify.py`, `verify-session-2-sanitized-html.py`,
   `setup-venv.ps1`, `setup-venv.sh`, `manual-review-screenshots.js`
   and `manual-review-output/`. Keep `update-dompurify.ps1` and
   `update-dompurify.sh`.
5. Remove the old bootstrap sections that sit outside the managed body
   in `CLAUDE.md`, `AGENTS.md` and `GEMINI.md`. Leave the managed body
   itself untouched. Remove the router lines from `.gitignore`.
6. Fix the remaining references to the old framework in `README.md`,
   `docs/planning/*.md` and the comment in
   `tests/access-code-gate.spec.js`. Afterwards, a search of tracked
   files for `ai-router`, `ai-led-session-workflow` and `session-sets`
   finds none, with these exceptions:
   - archived history: `rework-proposal.md` and
     `lessons-learned-archive.md`
   - the plan documents: `brief.md`, `solution-plan.md` and this file
   - the framework's own records: `docs/sessions/`, `docs/transcripts/`
     and the posture comment in `dabbler.yaml`

**Shown to work by:** `dabbler affected` naming the `node` suite for a
change to `renderer/index.html`, and the run of record (the `node`
suite, `npm test`) passing.

### Session 4: Restrict the sample loader

Change 5 of `docs/planning/solution-plan.md`. It is scheduled before
hosting so the renderer is never public with an open loader.

1. Register.
2. Add tests to `tests/open-and-save.spec.js` for three `?sample=`
   values: an absolute cross-origin URL, a protocol-relative URL
   (`//host/...`) and a `../` path. Each one must end in the existing
   "Sample load failed" state without fetching anything. Run that spec
   file alone (`npx playwright test tests/open-and-save.spec.js`) and
   see the new tests fail against today's loader.
3. Change the `?sample=` loader in `renderer/index.html` to accept only
   a relative path under `samples/`. Reject anything with a scheme, a
   leading `/` or `//`, a `..` segment or a backslash. A rejected value
   gets the "Sample load failed" state. Then run
   `tests/open-and-save.spec.js` and `tests/smoke.spec.js` alone to see
   the new tests pass and the existing sample loading still work.
4. Reword the empty-state tip in `renderer/index.html`
   (`.sample-note`). It should no longer speak only of serving the
   folder locally, and it keeps the
   `?sample=samples/simple-contact.form.json` example.

**Shown to work by:** the new tests in `tests/open-and-save.spec.js`,
and the run of record (the `node` suite, `npm test`) passing.

### Session 5: Continuous integration and GitHub Pages

Changes 3 and 4 of `docs/planning/solution-plan.md`. They share
`.github/workflows/ci.yml`.

The site is served at the custom domain `formapp.darndestdabbler.org`,
from the domain root. The domain is set in the repository's Pages
settings, so the workflow writes no `CNAME` file.

> **Prerequisites for the person, before this session starts:**
>
> - The repository is private. Make it public, or confirm a paid plan
>   that allows Pages on a private repository. The site is public
>   either way.
> - At the DNS host for `darndestdabbler.org` (DreamHost), add a `CNAME`
>   record for `formapp` pointing to `darndestdabbler.github.io`.
> - In the repository's Pages settings, set the source to GitHub
>   Actions and the custom domain to `formapp.darndestdabbler.org`.
>   Tick "Enforce HTTPS" once the certificate is issued.
>
> `darndestdabbler.org` is already verified for GitHub Pages on the
> account (the `_github-pages-challenge-darndestdabbler` TXT record,
> added for `clock.darndestdabbler.org`), so no new verification
> record is needed.

1. Register.
2. Write `.github/workflows/ci.yml` with a `test` job. It runs on push
   and pull request to `master`, on `ubuntu-latest`, and its steps are:
   check out, set up Node, `npm ci`,
   `npx playwright install --with-deps chromium`, `npm test`.
3. Add a `deploy` job to the same file. It needs `test`, runs only on
   a push to `master`, and publishes `renderer/` to GitHub Pages with
   `actions/configure-pages`, `actions/upload-pages-artifact` and
   `actions/deploy-pages`. It has the `pages: write` and
   `id-token: write` permissions and the `github-pages` environment.
4. Update `README.md`:
   - Add the public URL, `https://formapp.darndestdabbler.org/`, with
     a `?sample=samples/simple-contact.form.json` example.
   - Replace the end-user local quick start with that URL.
   - Keep the contributor's local loop (`npm run serve`, `npm test`)
     under Contributing.

**Shown to work by:** after the framework pushes, `gh run list` shows
the workflow green on the pushed commit, and
`https://formapp.darndestdabbler.org/` serves `index.html` over HTTPS
and loads the sample.

The `$id` in `schemas/form-schema.json` keeps its `github.io` URL. It
is an identifier, not a served address, and this session does not
change it.

### Session 6: Upgrade Playwright and pin the CI runner to Ubuntu 26.04

Session 5's workflow failed on its first push. `ubuntu-latest` now
resolves to Ubuntu 26.04, and the locked Playwright (1.59.1) refuses
`npx playwright install --with-deps chromium` there ("Playwright does
not support chromium on ubuntu26.04-x64"). The tests and the deploy
never ran. Playwright 1.65.2 supports Ubuntu 26.04. Pinning the runner
keeps a later move of `ubuntu-latest` from breaking CI the same way.

Other projects on this machine are not affected: each pins its own
Playwright, and the browser cache keeps builds side by side.

1. Register.
2. Upgrade `@playwright/test` to `1.65.2` in `package.json` and
   `package-lock.json` (`npm install -D @playwright/test@1.65.2`). Then
   download the matching browser locally with
   `npx playwright install chromium`, which writes only to
   `%LOCALAPPDATA%\ms-playwright`, and run `npm test` to see the suite
   pass on the new version.
3. In `.github/workflows/ci.yml`, change `runs-on` from `ubuntu-latest`
   to `ubuntu-26.04` in both the `test` and `deploy` jobs. Change
   nothing else in the workflow.

After pulling this session, each developer runs
`npx playwright install chromium` once.

**Shown to work by:** the run of record (the `node` suite, `npm test`)
passing on Playwright 1.65.2; after the framework pushes, `gh run list`
shows the workflow green on the pushed commit, with the `deploy` job
succeeding; and `https://formapp.darndestdabbler.org/` serves
`index.html` over HTTPS and loads the sample.

No release session is planned. Nothing is published to a package feed:
production is the GitHub Pages deployment from `master`, made by
Session 5's workflow.

### Session 7: Say the renderer is for AI-authored forms, and point AI to how

Change 6 of `docs/planning/solution-plan.md`. The model is
`darndestdabbler/uat-checklist-editor`, whose README has a "For AI
Agents" section that links its schema.

Form App has two kinds of user. An AI writes the form, and one or more
people fill it in. Each person fills in their own copy of the file and
gives their saved copy back to the AI.

A person may stand between them. For example, a developer has an AI
write the form, then shares the file by OneDrive or email with a link
to `https://formapp.darndestdabbler.org/`, and collects the saved files
the same way. Form App cannot know how a given form travels, so it
does not try to describe each route: whoever sends the form gives the
people filling it in explicit instructions for getting it and sending
it back.

1. Register.
2. Add a `## For AI agents` section to `README.md`, after Quick start.
   It says:
   - Form App is meant to be used by an AI to collect structured
     feedback from people. The AI writes a `.form.json` and gives each
     person their own copy. Each person opens it at
     `https://formapp.darndestdabbler.org/` with **Choose a Form
     File**, fills it in (in one sitting, or saving and reopening it
     to finish later), saves it to their own computer, and tells the
     AI they are done. Nothing is stored on a server.
   - When a person passes the form along (a developer who shares the
     file by OneDrive or email, for example), that person gives the
     people filling it in explicit instructions: download the `.json`
     file, open it in Form App, fill it in, click **Save & Mark
     Submitted**, and send the saved file back (by email, for
     example). An AI that writes a form for someone to pass along
     drafts those instructions with it.
   - The AI can tell a finished copy by its `status` of `"submitted"`:
     **Save & Mark Submitted** sets it, and only once the required
     fields are filled in. Plain **Save** leaves `"in-progress"`.
   - The schema is
     `https://github.com/darndestdabbler/html-json-form-app/blob/master/schemas/form-schema.json`,
     and `renderer/samples/` has working examples. Link each one, and
     do not copy the schema's field reference into the README.
   - Where the answers are in the saved file: each field's value, the
     submission status, and Submitted By, as the renderer writes them
     today.
   - One example prompt a person can give an AI, as in the
     uat-checklist-editor README.
3. In `renderer/index.html`, rewrite the empty state (`#empty-state`)
   for its two readers. Keep it static HTML, so an AI fetching the page
   reads it, and keep the **Choose a Form File** button. Use the page's
   existing styles and add no new CSS system.
   - **For the person** (the main text): the heading "Welcome to Form
     App!", then this text, in short paragraphs:

     > Form App allows artificial intelligence to create forms that
     > collect feedback from human beings. If you are working with AI
     > on a particular project, AI may want to get structured feedback
     > from you. Form App makes the feedback process easier.
     >
     > To get started, you need to open a .json file created for you by
     > AI. That JSON file tells Form App how to make the right kind of
     > form to collect your feedback. Once the form loads, you complete
     > the form as you would any online form. Then you save the form
     > back to a .json file on your local computer. No data is ever
     > saved on a server.
     >
     > Also, you can complete part of a form, save it, reload it, and
     > complete the rest of the form.
     >
     > When you have finished your feedback, click **Save & Mark
     > Submitted**, then please let your AI know that you finished your
     > feedback. If a person sent you the form, follow their
     > instructions for sending it back.

   - **For AI** (a smaller note after the button): "For AI: this page
     renders forms you write as `.form.json`." It links to
     `https://github.com/darndestdabbler/html-json-form-app#for-ai-agents`,
     with the link text "How to write a form".
   - The `?sample=` tip is for developers. It moves from the empty
     state to the README's Quick start, where the sample URL already
     is.
   - Name the app "Form App" where the page names itself before a form
     is loaded: the `<title>` (now "Access Form JSON Renderer") and
     the `#app-name-heading` default (now "Form Workspace"). A form's
     own branding still replaces the heading when it loads.
4. In `tests/smoke.spec.js`, extend the empty-state test to assert the
   "Welcome to Form App!" heading is visible, the page title is "Form
   App", and the AI link's `href` is the README anchor above. Update
   any existing test that expects the old title, heading or sample tip.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
which includes the new smoke assertion and the a11y suite on the empty
state; after the framework pushes, `gh run list` shows the workflow
green, and `https://formapp.darndestdabbler.org/` shows the statement
and the link, and the link opens the README section.

### Session 8: Fit the welcome page to a desktop window

Seen on the live site after Session 7, on a desktop browser:

- The welcome text sits in a narrow column on the left (paragraphs
  are capped at `54ch`), leaving most of the card empty.
- **Choose a Form File** and the "For AI" note fall below the fold.
- The status card above the welcome is tall and mostly empty before a
  form is loaded: the status pill ("Blank"), **Submitted By** and "No
  unsaved changes." mean nothing until a form is open.

Forms are mostly filled in on a desktop or laptop, so lay the page out
for that first, and keep it working on a narrow screen. **Choose a Form
File** stays at the bottom of the welcome: **Open Form** is in the top
bar.

1. Register.
2. In `renderer/index.html`, using the page's existing styles and no
   new CSS system:
   - Lay the empty state's content out as one column up to about
     `72ch` wide, centred in the card, with the text still
     left-aligned. On a narrow screen the column takes the full width.
   - While no form is loaded, hide the status pill, **Submitted By**
     and the `#canvas-meta` line, so the status card is one short row
     ("No file loaded" and its subtitle). They show as today once a
     form loads.
   - Together, these bring **Choose a Form File** and the "For AI"
     note into view without scrolling in a 1366×768 laptop window.
3. In `tests/smoke.spec.js`, at a 1366×768 viewport, assert that on
   the empty state **Choose a Form File** and the "How to write a
   form" link are in the viewport, and the status pill and
   **Submitted By** are hidden; and that once a sample loads through
   `?sample=`, the status pill and **Submitted By** are visible.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
including the smoke assertions and the a11y suite; after the framework
pushes, `gh run list` shows the workflow green, and
`https://formapp.darndestdabbler.org/` in a desktop browser shows the
welcome as a centred column, a one-row status card, and the button
without scrolling.

### Session 9: One place to save and finish, and a wider welcome

Seen on the live site after Session 8:

- The welcome column, capped at `72ch` (about 600px), still leaves
  wide empty margins on a desktop screen.
- A form has two Save buttons: **Save** in the top bar, and a card at
  the bottom of the form with **Save** and **Save & Mark Submitted**.
  The top bar never scrolls away (only the area below it scrolls), so
  the bottom card repeats what is already on screen.
- **Print / Save as PDF** and **Export for archive** are not part of
  the flow Form App is for: an AI asks, a person answers and saves.
  Export for archive saves the JSON with an `archivedAt` timestamp and
  then opens the print dialog, to keep a JSON and PDF pair for
  records. The print button's tests check only that it is wired up,
  not what the printed page looks like, and Ctrl+P prints the page
  anyway.

The top bar becomes the one place to save and finish:
**Open Form**, **Save**, **Mark Feedback as Complete**. The saved
file's data does not change: `status` is still `"submitted"` once the
form is complete, and `submittedBy` and `submittedDate` are written
as today.

1. Register.
2. In `renderer/index.html`, using the page's existing styles and no
   new CSS system:
   - Widen the welcome column from about `72ch` to about `100ch`, still
     centred, left-aligned, and full width on a narrow screen.
   - Add a **Mark Feedback as Complete** button to the top bar after
     **Save**. It does exactly what **Save & Mark Submitted** does
     today: it refuses, showing what is left, until every required
     field is filled in, nothing fails validation and every pre-filled
     value marked `requiresHumanReview` is confirmed; then it saves
     with `status` `"submitted"`. It is disabled until a form loads,
     and hidden when the renderer is embedded by a host, as the other
     save buttons are today.
   - Remove the bottom card (`.action-row`, with `#footer-save-button`
     and `#footer-submit-button`). Its messages (`#action-meta`: the
     download-fallback notice and the status hints) move to the status
     card's `#canvas-meta` line, so none is lost.
   - Remove **Print / Save as PDF** and **Export for archive**: both
     buttons, the export dialog and the code that writes `archivedAt`.
     Keep the print stylesheet and the printed footer, so Ctrl+P still
     prints the form cleanly.
   - In the welcome text, "click **Save & Mark Submitted**" becomes
     "click **Mark Feedback as Complete**".
3. Update the documents to match: in `README.md`, `renderer/README.md`,
   `schemas/README.md`, `schemas/form-schema.json` (descriptions only)
   and `docs/form-author-guide.md`, name **Mark Feedback as Complete**
   wherever **Save & Mark Submitted** is named, and remove the
   mentions of Export for archive, `archivedAt` and the print button.
   Leave the historical planning notes under `docs/planning/` as they
   are.
4. Update the tests to match:
   - Tests that drive `#footer-submit-button` drive the top-bar
     **Mark Feedback as Complete** button instead; tests that drive
     `#footer-save-button` use the top-bar **Save**.
   - Remove the tests for the print button and for the Export for
     archive flow from `tests/print-and-archive.spec.js`. Keep the
     checksum tests and the printed-footer tests, which still apply
     to Ctrl+P.
   - The embedded-mode tests in `tests/postmessage-contract.spec.js`
     assert the new button is hidden, and drop the removed buttons.
   - In `tests/smoke.spec.js`, the 1366×768 fit assertions still hold
     with the wider column; add that once a sample loads, the top bar
     has **Mark Feedback as Complete**, and that no Print, Export for
     archive or bottom Save button is on the page.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
including the a11y suite; after the framework pushes, `gh run list`
shows the workflow green, and `https://formapp.darndestdabbler.org/`
in a desktop browser shows the wider welcome; with a sample loaded,
the top bar shows Open Form, Save and Mark Feedback as Complete, and
the form has no bottom Save card.

### Session 10: Supported ways to call text out in authored HTML

Reported by a downstream consumer after Session 9:

- Authored HTML (`questionHtml`, `html-block`, `branding.footer.html`)
  cannot carry inline styles: the sanitizer strips every `style`
  attribute. To show text in red, the consumer borrows the
  `required-badge` class, the renderer's style for the required-field
  asterisk. That works only until the asterisk's style changes.
- `schemas/README.md` says "CSS classes from the schema's design tokens
  do styling", but no class is documented as one an author may rely
  on.

Bold, italics and code already have tags in the allowlist (`<strong>`,
`<em>`, `<code>`, `<pre>`), and `<code>` is already styled in question
HTML and `html-block`s, so they need nothing new. What is missing is a
way to mark text as important, to highlight it, to make secondary text
recede, and, for editing and review, to show text as removed or added.
Each is named for what it means, not how it looks, so a later restyle
breaks no form; there is no palette of colour classes. Where HTML
already has a tag for the meaning (`<mark>`, `<del>`, `<ins>`), the tag
is used rather than a class.

1. Register.
2. In `renderer/index.html`, using the page's existing styles and no
   new CSS system:
   - Add `mark`, `del` and `ins` to `SANITIZER_ALLOWED.tags`, with no
     attributes beyond the existing `class` (`cite` and `datetime` stay
     stripped). Nothing else in the allowlist changes.
   - Style the three tags in authored HTML explicitly, rather than
     relying on browser defaults, each passing WCAG AA contrast and kept
     visible when printed:
     - `<mark>`: a marker-style background with dark text.
     - `<del>`: struck through, on a light red tint.
     - `<ins>`: underlined, on a light green tint, so it does not read
       as a link.
   - Add two supported classes:
     - `important`: bold text in the `--danger` colour, so a form's
       `branding.colors.danger` still applies, and the meaning does not
       rest on colour alone.
     - `muted`: secondary text in the existing `--muted` colour, still
       passing WCAG AA contrast.
3. Use all five in `renderer/samples/ai-question-html.form.json`, so
   the sample shows authors how they look, including a change written
   as `<del>` followed by `<ins>`.
4. Update the documents:
   - In `schemas/README.md`, add `mark`, `del` and `ins` to the
     allowlist baseline, and replace "CSS classes from the schema's
     design tokens do styling" with the supported list: `<mark>` to
     highlight, `<del>` and `<ins>` for removed and added text (a
     modification is the pair), `class="important"` for important text,
     `class="muted"` for secondary text, and `<strong>`, `<em>`,
     `<code>`, `<pre>` as today. Say that every other class the renderer
     uses, such as `required-badge`, is internal and may change without
     notice.
   - In `docs/form-author-guide.md`, add a short section on calling text
     out, with an example of each. Say that screen readers do not
     announce `<del>` and `<ins>` by default, so where the difference
     matters the text says it in words too (for example, "Changed:
     <del>30 days</del> <ins>45 days</ins>").
   - `schemas/form-schema.json`: descriptions only, where they mention
     what authored HTML may contain.
5. Update the tests:
   - `tests/sanitized-html.spec.js`: `<mark>`, `<del>`, `<ins>`,
     `class="important"` and `class="muted"` survive sanitizing
     unchanged; `style`, event-handler, `cite` and `datetime` attributes
     on the new tags are stripped; the existing mutation-XSS tests still
     pass with the wider allowlist.
   - `tests/a11y.spec.js`: add `ai-question-html.form.json` to the
     samples the axe scan covers, so the new tags and classes are
     checked for contrast on screen; in print emulation, the `<mark>`,
     `<del>` and `<ins>` treatments are still applied.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
including the sanitizer and a11y suites; after the framework pushes,
`gh run list` shows the workflow green, and
`https://formapp.darndestdabbler.org/?sample=samples/ai-question-html.form.json`
shows highlighted, important, muted, removed and added text in the
sample.

### Session 11: Follow-ups an AI can ask for, and a navigation that shows what is left

Reported by the person after Session 10, from using forms in rounds: a
person fills in all or part of a form, an AI reads the saved file,
revises questions and hands it back, and the person fills in more.

- In a long form there is no quick way to find what is still open. The
  navigation lists every entry the same way, whether its fields are
  finished or not.
- The AI has no way to say "come back to this one, and here is why".
  `requiresHumanReview` is the nearest thing, and it does not fit: it
  means "I filled this in, check my value", it applies only to a
  populated field, it carries no reason, and it blocks **Mark Feedback
  as Complete**.
- The renderer cannot decide by itself whether a blank optional field
  matters. The AI that read the answers can.

Two additions, and the first one defines the second:

- A field may carry a `followUp`: a note the AI writes, shown on the
  field, which the person addresses by editing the answer or by saying
  no change is needed. Whether it was addressed is saved in the file,
  so the AI reads it on the next round.
- The navigation counts, for each entry, the fields that still need
  attention, and can be switched between **All** and **Needs
  attention**. A field needs attention when it is required and empty,
  fails validation, carries an unconfirmed `requiresHumanReview`, or
  has an open `followUp`. A blank optional field counts only when the
  AI flagged it.

What **Mark Feedback as Complete** requires does not change: an open
follow-up never blocks it. The person decides when they are done, and
the AI sees any follow-up left open in the saved file.

1. Register.
2. In `schemas/form-schema.json`, add an optional `followUp` to
   `baseField`: an object with no additional properties, holding
   `note` (required, a non-empty plain-text string) and `addressed`
   (optional boolean, absent meaning `false`). The description says who
   writes each: the AI writes `note`, the renderer writes `addressed`.
   Nothing else in the schema changes, so every existing file still
   validates.
3. In `renderer/index.html`, show and track follow-ups, using the
   page's existing styles and tokens and no new CSS system:
   - A field with a `followUp` shows a callout on the field, in the
     place the `requiresHumanReview` notice takes, reading
     "Follow-up: " and then the note. The note is written as text
     (`textContent`), never as HTML, so it does not pass through the
     sanitizer and markup in it shows as typed.
   - While open, the callout has a **No change needed** button.
     Editing the field, or clicking the button, sets
     `followUp.addressed` to `true` and marks the form as changed. The
     callout stays on the field with its note, now reading
     "Addressed: " and then the note, with a **Reopen** button that
     sets `addressed` back to `false`. The two lead-ins differ so that
     a browser search for "Follow-up:" finds only the open ones.
   - The state does not rest on colour alone, the buttons are native
     `<button>`s reachable by Tab, and the callout is tied to its
     control with `aria-describedby`.
   - **Save** and **Mark Feedback as Complete** both write `followUp`
     as it stands, `addressed` included. Unlike `requiresHumanReview`
     it is not purged on completion: the AI reads it.
   - Open follow-ups do not disable **Mark Feedback as Complete** and
     are not counted in the `renderer.validationBlocked` message. The
     summary line gains a clause, "N follow-ups still open.", in the
     way it carries the AI-suggested clause today, so a form with no
     `navigation` still says how many are left.
   - In a repeating section, `followUp` sits on the field definition
     and so covers the column as a whole, as `requiresHumanReview`
     does: it is addressed once, and counted once.
   - On a field that takes no answer (`label`, `html-block`) a
     `followUp` is ignored.
   - When printed, the callout and its note show and its buttons do
     not.
4. In `renderer/index.html`, make the navigation show what is left:
   - One pure function, taking the field entries and returning which
     need attention and why (required and empty, validation error,
     `requiresHumanReview`, open `followUp`), is the single source for
     the counts and the filter. Conditionally hidden fields and fields
     in a locked section never count. A repeating column counts once,
     however many rows it has; a repeating section's row-count error
     counts as one item for that section.
   - A field is counted under the navigation entry that highlights
     when the field has focus (`findNavigationMatch`), so the counts
     follow the mapping the pane already uses. An entry with only
     `children` shows the sum of its children.
   - Each navigation entry with a count above zero shows the number,
     and its accessible name says it ("Approval, 2 need attention").
     An entry at zero shows no number.
   - Under the navigation title, a pair of buttons, **All** and
     **Needs attention (N)**, with `aria-pressed`, N being the total.
     On a narrow screen the same pair sits beside **Jump to Section**,
     and the two pairs stay in step.
   - In **Needs attention**, entries at zero are hidden in the pane
     and left out of the **Jump to Section** list. A parent stays
     while any child shows. The active entry stays until another entry
     becomes active, so the entry a person is working in does not
     vanish as they finish it. When nothing is left the pane says
     "Nothing needs attention." and **All** is still there.
   - Counts and the filtered list update as the person works, on the
     validation refresh the page already runs.
   - The choice is view state: it is not written to the file, and
     every load starts on **All**.
5. Add `renderer/samples/follow-up-review.form.json`, a second-round
   form that validates against the schema: several sections with
   `navigation`, one of them tabbed; an open follow-up on an answered
   field, one on a blank optional field, one on a field in a tab that
   is not the first, and one already `addressed`; one
   `requiresHumanReview` value; and at least one section with nothing
   left, so the filter has something to hide.
6. Update the documents:
   - `schemas/README.md`: a "Follow-ups — `followUp`" section after
     the `requiresHumanReview` section, with the lifecycle as a table
     (edit, **No change needed**, **Reopen**, **Save**, **Mark Feedback
     as Complete**), how it differs from `requiresHumanReview`, that
     the note is plain text, and the repeating-column rule. Add the
     sample to the sample list.
   - `README.md`, under "For AI agents": a "Working in rounds"
     subsection. To ask a person to revisit a field, set its
     `followUp.note` and hand the file back; when it returns,
     `followUp.addressed` says which the person handled; remove a
     `followUp` once it is settled, or write a new `note` without
     `addressed` to ask again. Say that follow-ups do not block
     **Mark Feedback as Complete**, that a long form should declare
     `navigation` so the person gets the counts and the filter, and
     that the person can also search the page for "Follow-up:". Add
     the sample to the list, and say in "Reading the answers" where
     `followUp` sits.
   - `renderer/README.md`: follow-ups, and the navigation counts and
     filter, in "What the Renderer Supports".
   - `docs/form-author-guide.md`: a short section on asking for a
     follow-up, with one example, and when to use `followUp` rather
     than `requiresHumanReview`.
7. Update the tests:
   - A new `tests/follow-up.spec.js`, with a fixture built in the
     test as `tests/batch-validation.spec.js` builds its own:
     - the callout shows "Follow-up: " and the note, and a note
       holding markup shows it as text;
     - typing in the field addresses it, and the note is still shown,
       now under "Addressed: ";
     - **No change needed** addresses it and **Reopen** opens it
       again, both driven by keyboard as well as by click;
     - **Save** writes `followUp.addressed: true` with the note
       unchanged, and reloading the saved file shows it addressed;
     - with only follow-ups open, **Mark Feedback as Complete** is
       enabled, and the file it writes still holds every `followUp`;
     - the summary line counts open follow-ups;
     - a follow-up on a repeating column counts once, and one on an
       `html-block` shows nothing;
     - the pure function, called in the page as the operator helpers
       are, returns each of the four reasons and skips conditionally
       hidden fields.
   - `tests/navigation.spec.js`, with the new sample:
     - each entry shows its count, and an entry with nothing left
       shows none;
     - **Needs attention** hides the finished entries and **All**
       brings them back, by click and by keyboard, with
       `aria-pressed` following;
     - a follow-up in a tab that is not showing is counted, and
       clicking its entry shows the tab and focuses the field;
     - finishing the last item under the active entry keeps the entry
       until another is chosen;
     - with everything addressed, the pane says "Nothing needs
       attention.";
     - at the narrow viewport, **Jump to Section** lists only the
       entries that need attention once the filter is on;
     - the existing assertions on the `expense-report` entries'
       text are updated for the counts those entries now show.
   - `tests/a11y.spec.js`: add the new sample to the samples the axe
     scan covers, with the filter both off and on; the focus-contrast
     check covers the **All** / **Needs attention** buttons and the
     callout's button; in print emulation the callout's note is
     visible and its buttons are not.
   - `tests/postmessage-contract.spec.js`: a form with an open
     follow-up and nothing else outstanding submits, and
     `renderer.submitted` carries the `followUp` in its data.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
including the new follow-up spec and the navigation and a11y suites;
after the framework pushes, `gh run list` shows the workflow green, and
`https://formapp.darndestdabbler.org/?sample=samples/follow-up-review.form.json`
shows the follow-up callouts, a count on each navigation entry that has
something left, and **Needs attention** narrowing the navigation to
those entries.

### Session 12: Validate every sample against the schema

Found in Session 11. Its plan asked for a sample "that validates
against the schema", and nothing in the repository can check that: no
test validates a `.form.json` file, and there is no schema validator
among the dev dependencies. `follow-up-review.form.json` was checked
by reading the schema's definitions, not by a tool. The same is true
of every sample before it, so a sample that no longer matches the
schema, or a schema change that breaks a sample, goes unnoticed. The
schema is the contract every producer of `.form.json` files writes to
(`docs/planning/project-guidance.md`), and the samples are what AI
authors are pointed to as working examples.

The validator is a dev dependency used only by the tests. The renderer
stays a single file with no dependency, and the test framework stays
Playwright: the new spec runs under `npm test` like the others, so CI
runs it with no change to the workflow.

Draft 2020-12 treats `format` as an annotation, not an assertion, and
the schema relies on that: the date and time fields pair `format` with
a `pattern` that also accepts an empty string, which a format
assertion would refuse. The validator therefore leaves formats
unchecked, and the patterns carry the checks.

> **For the person:** step 2 installs a package from the npm registry.
> In Session 11 running `ajv-cli` through `npx` was refused by the
> permission check; if the install is refused too, the step is reported
> blocked and the person approves the install or runs it.

1. Register.
2. Add `ajv` (the current release, which validates draft 2020-12
   through its `ajv/dist/2020` entry point) to `devDependencies` with
   `npm install -D ajv`, so `package.json` and `package-lock.json`
   both record it. Add nothing else: `ajv-formats` is not needed,
   because formats are not asserted.
3. Add `tests/utils/schema-validator.js`, which compiles
   `schemas/form-schema.json` once with Ajv's draft 2020-12 class, in
   strict mode, with `allErrors: true` and `validateFormats: false`,
   and exports a function that takes a parsed form and returns
   `{ valid, errors }`, the errors as Ajv reports them. If strict mode
   refuses the schema itself, the cause is a mistake in the schema:
   fix it in `schemas/form-schema.json` without changing what any
   existing file is allowed to hold, and say so in the step's notes.
   Strict mode is not turned off to get past it.
4. Add `tests/schema.spec.js`, which uses no browser page:
   - the schema compiles;
   - every file in `renderer/samples/` whose name ends in
     `.form.json` validates, each as its own test named after the
     file, with the validator's errors in the failure message. The
     list is read from the directory, so a new sample is covered
     without editing the spec;
   - a sample that is deliberately invalid is named in the spec with
     the reason, and the test asserts that it fails, and on the error
     it is meant to fail on. Whether any sample is deliberately
     invalid is found by reading it and the documents that describe it
     (`broken-prefill.form.json`, for one, holds pre-filled values
     that fail the form's own `validation`, which is not the same as
     failing the schema). A sample that fails without having been
     made to is fixed in the sample, without changing what it
     demonstrates, and named in the step's notes;
   - three small forms built in the test show the validator is not
     passing everything: one with an unknown property on a field, one
     with a `followUp` missing its `note`, and one with a `value` on
     an `html-block`, each refused.
5. Update the documents:
   - `schemas/README.md`, under "Sample Forms": every sample is
     validated against the schema by `tests/schema.spec.js`, and a new
     sample is picked up from the directory.
   - `README.md`, under "Contributing": a schema change, or a new or
     changed sample, is checked by `npm test`, and
     `npx playwright test tests/schema.spec.js` runs that check alone.

The fixtures that specs build inside a test, and the files the
renderer saves, are not validated by this session. A test that wants
to check one can call the helper from step 3.

No release session is planned. Nothing is published to a package feed.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
including `tests/schema.spec.js` with one passing test per sample and
the three refusals; after the framework pushes, `gh run list` shows the
workflow green on the pushed commit.

### Session 13: Hold the renderer to WCAG 2.1 Level AA

Asked for by the person after Session 12. The README says WCAG 2.1
Level AA is "actively enforced", and what the tests prove is narrower:

- The axe scan fails only on serious and critical violations. Minor
  and moderate ones are printed and passed, and they can be AA
  failures.
- Six of the thirteen samples are not scanned, among them the
  access-code gate and the rich-text fields.
- Nearly every scan is of a form as it loads. A form showing
  validation errors, a tab that is not the first, an added row and a
  completed form are not scanned.
- Nothing checks reflow (1.4.10), text spacing (1.4.12), resized text
  (1.4.4), or that every control is reached by keyboard (2.1.1).
- A field about the person filling the form in cannot say what it is
  for (1.3.5): the schema has no `autocomplete`.
- No document says, criterion by criterion, how each is met.

An automated suite cannot prove conformance by itself: some criteria
need a person with a screen reader. This session makes the automated
gate strict and broad, fixes what it finds, and writes down which
criteria tests prove and which a person checks. The claim in the
README is then exactly what the record supports.

The test framework stays Playwright with `@axe-core/playwright`, and
the suite stays Chromium. The renderer stays one file with no
dependency. No axe rule is disabled and no element is excluded from a
scan to get a test to pass.

> **For the person:** three choices are made here, and each can be
> changed before the session starts. A brand palette that fails
> contrast still loads with a warning, and is recorded as the author's
> responsibility; the alternative is to fall back to the default
> colours. The schema gains an optional `autocomplete`. Firefox and
> WebKit are added by Session 14, not here. Step 8 leaves a manual
> checklist that only a person can sign.

1. Register.
2. In `schemas/form-schema.json`, add an optional `autocomplete` to the
   field types that render a single-line text control: a non-empty
   string holding an HTML autofill token list (`name`, `email`, `tel`,
   `street-address` and the like). In `renderer/index.html`, set it as
   the control's `autocomplete` attribute; a field without it is
   rendered as today. Nothing else in the schema changes, so every
   existing file still validates. Set it on the name, email and phone
   fields of the samples that ask the person for their own details.
3. In `tests/a11y.spec.js`, make the axe scan strict:
   - a violation of any impact under the `wcag2a`, `wcag2aa`,
     `wcag21a` and `wcag21aa` tags fails the test;
   - a result axe returns as incomplete fails too, unless the spec
     names that rule and target with the reason it was checked another
     way;
   - the sample list is read from `renderer/samples/`, as
     `tests/schema.spec.js` reads it, so a new sample is scanned
     without editing the spec;
   - `contrast-failing.form.json` is named in the spec as deliberately
     failing: the test asserts it fails on `color-contrast` and on
     nothing else, and that the renderer's contrast warning is shown.
4. In `tests/a11y.spec.js`, scan the states a person reaches, each
   under the same strict gate:
   - the welcome page before a form is opened;
   - the access-code gate before it is unlocked, and after a wrong
     code;
   - a form with its validation errors and summary showing;
   - the pre-fill issues panel;
   - each tab of a tabbed section, and a repeating section after a row
     is added;
   - a form marked complete;
   - the narrow layout, with **Jump to Section** open.
5. Add the checks axe does not make, as helpers under `tests/utils/`
   where they are reused, each run on every sample:
   - reflow (1.4.10, 1.4.4): at 320 and at 640 CSS pixels wide the
     page has no horizontal scroll and no control is cut off;
   - text spacing (1.4.12): with the criterion's four spacing values
     applied, no text is clipped or overlaps;
   - keyboard (2.1.1, 2.1.2, 2.4.3): Tab from the top reaches every
     visible, enabled control, in document order, and leaves each one,
     the rich-text editor included;
   - focus visible (2.4.7, 1.4.11): the focus-contrast check runs on
     every kind of control the samples render, not a chosen few, and
     the boundary of each input clears 3:1 against its background;
   - errors (3.3.1, 3.3.3, 4.1.3): each invalid control has
     `aria-invalid`, is described by a non-empty message, and the
     summary is a status region;
   - label in name (2.5.3): where a control has an `aria-label`, its
     visible label's text is contained in it;
   - input purpose (1.3.5): a field with `autocomplete` renders the
     attribute.
6. Fix in `renderer/index.html` every failure steps 3 to 5 find, with
   the page's existing tokens and styles. Each fix is named in the
   step's notes with the criterion it answers. A failure that cannot be
   fixed without changing what a form is allowed to hold is reported
   blocked, not passed over.
7. Where an author can break a criterion the renderer cannot fix
   (brand colours, the text of a label, markup in authored HTML), the
   renderer warns at load in the way it warns about contrast today.
   Find which of these the sanitizer already rules out, and add a
   warning only for what is left.
8. Add `docs/accessibility-conformance.md`:
   - a table with one row for each of the 50 Level A and AA success
     criteria of WCAG 2.1: whether it applies and why not if it does
     not, how the renderer meets it, and what shows it — the named
     test, or "manual";
   - what an author is responsible for, with the warning that tells
     them;
   - a manual checklist for the rows marked "manual": a pass with a
     screen reader through one sample from open to complete, the page
     at 200% zoom, and the judgments no test makes (colour not the
     only cue, meaningful sequence, headings and labels that describe).
     It ends with a dated sign-off table, left empty for the person.
9. Update the documents:
   - `README.md`, "Accessibility commitment": say what the automated
     suite proves, that the manual checklist covers the rest, and link
     the conformance record. It does not claim a manual pass that has
     not been signed.
   - `README.md`, "For AI agents", `schemas/README.md` and
     `docs/form-author-guide.md`: `autocomplete`, when to set it, and
     the author's responsibilities from step 8.
   - `renderer/README.md`: `autocomplete` in "What the Renderer
     Supports".

A manual audit is not done by this session. Testing in Firefox and
WebKit is Session 14's. WCAG 2.2 and Level AAA are not targeted.

No release session is planned. Nothing is published to a package feed.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with the axe scan failing on any violation, one scan per sample read
from the directory, the scans of step 4 and the checks of step 5 all
passing; `docs/accessibility-conformance.md` has a row for every
Level A and AA criterion, each naming a test or the manual checklist;
after the framework pushes, `gh run list` shows the workflow green on
the pushed commit.

### Session 14: Support Chrome, Edge, Safari and Firefox, and test each engine

Asked for by the person after Session 13 was planned: the renderer is
to support Chrome, Edge, Safari and Firefox at a minimum.

- Every test runs in one browser. `playwright.config.js` has a single
  project, `chromium`, so nothing has ever run the renderer in
  Firefox's engine or Safari's.
- Chrome and Edge are both built on Chromium, so that one project
  speaks for both. Firefox (Gecko) and Safari (WebKit) are the two
  nothing speaks for.
- `renderer/README.md` asks for "Chrome or Edge" for the full
  experience and says other modern browsers "still work", which no
  test shows. No document names the browsers that are supported.
- One difference is by design and stays: Firefox and Safari do not
  implement the File System Access API, so there **Open** uses a file
  picker and **Save** downloads a new file. The specs already drive
  that path, by removing the API before each test.

This session runs the whole suite, the accessibility suite of Session
13 included, in all three engines, fixes what fails, and names the
four browsers as supported. Playwright's WebKit is Safari's engine and
not Safari itself, and on the CI runner it is the Linux build: it is
the nearest a test can get without a Mac, and the documents say so.

The test framework stays Playwright, and the renderer stays one file
with no dependency. A test is not skipped in an engine to get the run
green: where a browser really behaves differently, the test asserts
what that browser does, and the difference is written down.

> **For the person:** the suite runs three times over, so the run of
> record and the CI run take about three times as long. Step 2
> downloads the Firefox and WebKit builds to this machine; if the
> install is refused by the permission check, the step is reported
> blocked and the person approves it or runs it. Step 6 adds one
> manual check in real Safari, for a person with a Mac or an iPhone.

1. Register.
2. In `playwright.config.js`, add the projects `firefox`
   (`devices['Desktop Firefox']`) and `webkit`
   (`devices['Desktop Safari']`) beside `chromium`, and install both
   builds locally with `npx playwright install firefox webkit`. The
   version of `@playwright/test` does not change.
3. Run the suite in the two new engines and fix what fails:
   - a failure that shows the renderer misbehaving in that browser is
     fixed in `renderer/index.html`, with the page's existing styles
     and tokens and no code that tests for a browser by name;
   - a failure that comes from how the test drives the browser (how
     focus moves on Tab, how a date control is typed into, how a
     download is caught) is fixed in the test or its helper, without
     weakening what it asserts in Chromium;
   - each fix is named in the step's notes with the engine it answers.
4. In `.github/workflows/ci.yml`, change the install step to
   `npx playwright install --with-deps chromium firefox webkit`.
   Nothing else in the workflow changes: `npm test` runs every
   project, and the deploy job still needs the test job.
5. Add to `docs/planning/lessons-learned.md` each way the engines
   differed that a later session would trip on, in the form the
   entries there take.
6. Update the documents:
   - `renderer/README.md`, "Browser Requirements": the supported
     browsers are current Chrome, Edge, Firefox and Safari; all four
     do everything, and in Firefox and Safari **Open** uses a file
     picker and **Save** downloads a file, because they have no File
     System Access API.
   - `README.md`: the same list in one line, with a link to that
     section, and under "Contributing" that `npm test` runs three
     engines and `npx playwright test --project=chromium` runs one.
   - `docs/accessibility-conformance.md`: the automated rows are
     proved in all three engines; the manual checklist gains a pass in
     real Safari, with VoiceOver, and its own row in the sign-off
     table.

Mobile layouts beyond what the narrow-viewport tests already cover,
and browsers older than the current releases, are not part of this
session. Branded Chrome and Edge builds are not run as separate
projects: they are Chromium.

No release session is planned. Nothing is published to a package feed.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with every spec passing under the `chromium`, `firefox` and `webkit`
projects and none skipped by engine; after the framework pushes,
`gh run list` shows the workflow green on the pushed commit, its test
job having run all three.

### Session 15: An optional `assignment` block that says where a copy came from

Asked for by the person, with Session 16: Dabbler Tracker, which embeds
this renderer, needs both before its own session 14 can start (its
`docs/planning/solution-plan.md`, section 9).

A host that issues a form to a person stamps the copy with what it was
issued for, so that a downloaded or offline copy still says where it
came from. The schema refuses unknown top-level properties, so today a
stamped copy would not validate. The block is information, never
authorization: anyone holding the file can edit it, and a host decides
what a person may do from its own records.

The renderer does not show the block and does nothing with it but keep
it. The `postMessage` protocol stays at version 1.

> **For the person:** the three ids and `formVersion` are integers, as
> Tracker's are. `assignment.formVersion` is the host's version number
> and is separate from the existing top-level `formVersion`, which is a
> string the form's author writes.

1. Register.
2. In `schemas/form-schema.json`, add an optional top-level
   `assignment` object that allows no other property and, when present,
   requires all five: `projectId`, `assignmentId`, `formId` and
   `formVersion`, each an integer of at least 1, and `issuedTo`, a
   non-empty string naming the person the copy was issued to. Its
   description says it is information and not authorization. Nothing
   else in the schema changes, so every existing file still validates.
3. In `tests/schema.spec.js`, small forms built in the test show that a
   full block validates, and that one missing `issuedTo` and one with
   an unknown property are refused.
4. Show that the renderer keeps the block unchanged, and fix
   `renderer/index.html` only if it does not:
   - in `tests/open-and-save.spec.js`, a form with the block still has
     it after **Save**, and after it is marked complete;
   - in `tests/postmessage-contract.spec.js`, `renderer.draftSaved` and
     `renderer.submitted` carry it, and when a draft is restored the
     block comes from the form the host sent, not from the draft.
5. Update `schemas/README.md`: a row in "Top-Level Fields", and a short
   "Assignment" section with an example, who writes the block, and that
   it is never authority. In `README.md`, "Writing a form", say that an
   AI author leaves it out: the host writes it.

No release session is planned. Nothing is published to a package feed.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with the new schema, save and `postMessage` tests passing in all three
engines; after the framework pushes, `gh run list` shows the workflow
green on the pushed commit.

### Session 16: A validation core with no DOM, that a server can run

Asked for by the person, with Session 15. Dabbler Tracker must refuse
an invalid submission on its server. A second rule engine in C# would
drift from this one, so Tracker takes the renderer's own validation
code out of `renderer/index.html` and runs it with Jint, a .NET
JavaScript interpreter. That code cannot run there today:

- `validateField` and `resolveReferencedValue` read the field registry
  that rendering builds, and whether a field is hidden is stored on its
  registry entry by a function that also changes the page.
- `extractPlainText`, behind the required and length checks on rich
  text, uses `DOMParser`, and its fallback gives different answers (it
  leaves entities undecoded).
- `revalidateRepeatingBounds` finds sections and writes messages in one
  function.

There is also a defect. A repeating section outside its `minRows` or
`maxRows` disables **Mark Feedback as Complete**, but `saveForm` does
not check it, so an embedded form whose host asks it to submit goes
through. The renderer and a server running the core would then
disagree.

The renderer stays one file with no dependency, and keeps one copy of
the rules: it calls the core itself. Messages do not change.

> **For the person:** three choices are made here, and each can be
> changed before the session starts.
>
> - Row limits block submission, which fixes the defect above.
> - The core checks every section unless its caller names locked ones.
>   The renderer names the sections still behind the access code, as
>   today. A server names none, so it refuses a form whose locked
>   sections still have required fields empty, although the renderer
>   lets that form through. The access code is not a security boundary,
>   and a server cannot trust a file's word on what was locked.
> - An unconfirmed `requiresHumanReview` still blocks submission in the
>   renderer only. It is not in the core, because the renderer removes
>   the flags from what it submits.

1. Register.
2. In `renderer/index.html`, add the core as a `<script>` element of
   its own, before the main script, whose whole content lies between
   the lines `// BEGIN validation core` and `// END validation core`,
   each appearing exactly once in the file. The text between them is a
   complete script that:
   - uses only the ECMAScript language and its built-in objects: no
     `window`, `document`, `DOMParser`, `Intl`, `console`, timers or
     current time, and nothing defined elsewhere in the page;
   - defines one global, `validationCore`, whose `validateForm(formData,
     lockedSectionIds = [])` changes nothing it is given and returns
     `{ errors, hiddenFields }`, both plain JSON values;
   - gives each error as `{ sectionId, tabId, rowIndex, fieldId, kind,
     message }`, in form order. `kind` is `required`, `invalid`,
     `below-min` or `above-max`; `tabId`, `rowIndex` and `fieldId` are
     `null` where they do not apply. `hiddenFields` identifies, by the
     same first four members, each field that `visible` or
     `visibleWhen` hides.

   Move the existing rules into it with their messages: `required`,
   lengths, `pattern`, `min` and `max`, `notIn`, `oneOfFields`,
   `crossFieldEquals`, `customRule`, `customRules`, `visible`,
   `visibleWhen` and the row limits. It walks standard, tabbed and
   repeating sections itself, skips display-only and unsupported field
   types, and resolves a referenced field in the order
   `resolveReferencedValue` does now: the same row, the same section,
   anywhere outside a row, then the first match.
3. Make `extractPlainText` in the core work without `DOMParser`, with
   the results it gives today: `<br>` is a space, other tags are
   removed and leave nothing, entities are decoded, and white space is
   collapsed and trimmed. It decodes numeric references and `&amp;`,
   `&lt;`, `&gt;`, `&quot;`, `&apos;` and `&nbsp;`, which covers what
   the rich-text editor writes; any other named entity in a pre-filled
   value is counted as written, and `schemas/README.md` says so.
4. Make the renderer use the core. One call supplies what
   `applyConditionalVisibility`, `revalidateAllFields`,
   `revalidateRepeatingBounds` and `countRequiredRemaining` work out
   today, and those functions only put the result on the page. Delete
   the code this replaces. The functions the specs reach through
   `window.__validationOperators` and
   `window.__controlsAndBrandingPolish` stay reachable there, from the
   core. In `saveForm`, row-limit errors block submission too, and
   `renderer.validationBlocked` includes them in `errorCount`.
5. Add `tests/validation-core.spec.js`:
   - each marker appears once, and the text between them, taken from
     the file as Tracker will take it, runs in a bare Node `vm` context
     that has no browser objects;
   - in that context, a passing and a failing case for each rule of
     step 2, in standard, tabbed and repeating sections where it can
     differ, with `extractPlainText`'s cases and a locked section named
     and not named;
   - for every sample without an access code, the core run in the `vm`
     on the data the page holds gives the errors the page shows after
     an attempt to submit;
   - the input is unchanged by the call.

   In `tests/postmessage-contract.spec.js`, a submit request on a form
   below `minRows` gets `renderer.validationBlocked` with an
   `errorCount` of 1, and no `renderer.submitted`.
6. Update the documents. `renderer/README.md` gains "The validation
   core": the markers, the call, what it returns, the language limits,
   what a server passes for locked sections, and that a server
   validates against its own copy of the form's rules, because a
   submitted file carries its rules with it and they can be edited.
   The markers, `validateForm` and its result are a contract with other
   repositories, so `docs/planning/project-guidance.md` says that
   changing them needs a new renderer release.

Tracker's own work, running the core with Jint and comparing the two
engines, is that repository's session.

No release session is planned. Nothing is published to a package feed.
Tracker pins a git tag, so after this session closes and the workflow
is green, the person tags the commit and pushes the tag:

    git tag -a renderer-v1.2.0 -m "Renderer 1.2.0: assignment block, DOM-free validation core; postMessage protocol version 1"
    git push origin renderer-v1.2.0

The version is a minor one: every existing form still loads, and the
protocol does not change.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with `tests/validation-core.spec.js` and every existing validation,
navigation and accessibility test passing in all three engines; after
the framework pushes, `gh run list` shows the workflow green on the
pushed commit.

### Session 17: Pass the accessibility suite on the Linux runner

Asked for by the person: CI is red and is to be fixed.

The workflow has failed on every push since Session 14 added Firefox
and WebKit. The same 9 tests fail each time and the rest pass. All 9
are accessibility checks, and all 9 fail only on Linux: the run of
record is on Windows, where they pass, so Sessions 14 to 16 closed
with the workflow red. The deploy job needs the test job, so the
public site has not been updated since Session 13.

On the run for commit 1b93f67:

- **Text spacing (SC 1.4.12), 4 failures:** Firefox and WebKit, on
  `branded-footer-favicon` and `richtext-and-repeating`.
  `.topbar-filename` clips at `max-width: 260px` with an ellipsis, and
  with the spacing applied the file name needs 264 to 265px in the
  runner's fonts. Text is lost.
- **Keyboard order (SC 2.4.3), 2 failures:** WebKit, on
  `ai-question-html` and `branded-footer-favicon`. Tab reaches the
  links. The test leaves links out of the expected stops whenever the
  engine is named `webkit`, and the Session 14 entry in
  `docs/planning/lessons-learned.md` says the Linux build keeps links
  off Tab. It does not.
- **Print text size, 1 failure:** Firefox, on `ai-question-html`.
  `<code>` in `questionHtml` computes to 11.4px, under the 12px
  minimum: `font-size: 0.95em` on a 12px base. Why only Firefox on
  Linux reports it is not established.
- **Focus indicator (SC 1.4.11), 2 failures:** WebKit, on
  `expense-report` at 1280px and 430px. The date control
  `#employee-info-base-trip-start-date` has no outline and no
  box-shadow when the helper focuses it. Whether the renderer or the
  helper is at fault is not established.

The rules of Session 14 hold. A test is not skipped in an engine or on
a platform to get the run green, and no assertion is weakened. The
page gets no code that tests for a browser by name. The renderer stays
one file with no dependency, and the version of `@playwright/test`
does not change.

> **For the person:** the Windows run of record cannot show these
> fixed, so steps 2 and 7 run the suite in a Linux container. This
> machine uses **Podman**, not Docker Desktop: the commands are
> `podman`, and `podman-machine-default` must be running
> (`podman machine start`). If the image cannot be pulled or the
> container cannot be run, the step is reported blocked, and the fixes
> are not reported on the strength of the Windows run alone.
>
> The file name in the top bar wraps onto further lines when it is
> long, in place of the ellipsis. That is the person's choice.

1. Register.
2. Reproduce the 9 failures in Linux before changing a file. Run the
   `mcr.microsoft.com/playwright` image tagged for the installed
   version of `@playwright/test` with `podman run --rm`, the repository
   mounted read-only. Inside the container, copy it to a directory of
   the container's own, leaving out `node_modules`, then run `npm ci`
   and `npx playwright test` there, with `CI=1` set as the workflow
   has it. Nothing is written to the working tree. Name in the step's
   notes each failure seen and the cause of the two not established
   above. A failure CI shows that the container does not is named too,
   with what differs.
3. Top bar file name. In `renderer/index.html`, `.topbar-filename`
   wraps inside its width and no longer clips: no `overflow: hidden`,
   no ellipsis, and a long name with no spaces breaks where it must.
   The top bar grows in height to hold it and nothing overlaps. It
   stays hidden at 760px and below, as now. The text-spacing test does
   not change.
4. Keyboard walk. In `tests/utils/wcag-checks.js`, `keyboardWalk` finds
   out whether this browser puts links on Tab by trying it on a link
   it adds to the page and then removes, and no longer takes it from
   its caller. Where links are on Tab they are expected stops, in
   document order; where they are not, each is held to `tabIndex >= 0`
   as now. `tests/wcag-checks.spec.js` stops passing `tabsToLinks` and
   its comment says what is true.
5. Print text size. In the `@media print` block of
   `renderer/index.html`, `code` in a question's HTML, in an HTML
   block and in the branded footer is no smaller than the text around
   it. The print test does not change.
6. Date control focus. If step 2 shows the indicator really missing in
   Linux WebKit, fix it in `renderer/index.html` with the existing
   focus styles and tokens, for every control of that kind. If it
   shows the helper not putting the browser in keyboard focus there,
   fix `tests/utils/focus-contrast.js`, with what it asserts in the
   other engines unchanged. The step's notes say which it was and how
   that was shown.
7. Run the whole suite in the container as in step 2, on the changed
   tree: every spec passes under `chromium`, `firefox` and `webkit`,
   with none skipped. The Windows run still passes.
8. In `docs/planning/lessons-learned.md`:
   - correct "WebKit Keeps Links Off Tab": the Linux build Tabs to
     links, and the walk asks the browser;
   - add an entry: the run of record is Windows and CI is Linux, fonts
     and WebKit differ between them, and a session that changes
     layout, focus or keyboard behaviour runs the suite in the Linux
     container with Podman before it reports, with the command.
9. In `README.md`, under "Contributing", give that command in one
   line.

Making the Linux run part of the framework's run of record, and
changing what the workflow runs, are not part of this session.

No release session is planned. Nothing is published to a package feed.
`renderer-v1.2.0` is already tagged at 1b93f67 and does not move.
Steps 3 and 5 change the renderer's styles, so after this session
closes and the workflow is green, the person tags the commit and
pushes the tag:

    git tag -a renderer-v1.2.1 -m "Renderer 1.2.1: top bar file name wraps, code keeps its size in print; postMessage protocol version 1"
    git push origin renderer-v1.2.1

The version is a patch: no form, schema or protocol change.

**Shown to work by:** the run of record (the `node` suite, `npm test`)
passing on Windows, and the container run of step 7 passing in all
three engines; after the framework pushes, `gh run list` shows the
workflow green on the pushed commit, with its deploy job run.

### Session 18: A `walkthrough` field that shows a workflow as a series of steps

Asked for by the person, with Sessions 19 and 20: a form is to show a
workflow as a series of images, mockups before work starts and
screenshots after, so that a person can say whether the flow is right
before it is built or before users see it. Dabbler Tracker will use it
for mockups in clarification and for a business analyst's check of
what a development run built (its sessions 40 to 43).

Today a form can show an image only inside authored HTML: `<img>` is
on the sanitizer's list, in `questionHtml` and in an `html-block`.
That gives no order, no captions the renderer knows of, and nothing a
question can point at. This session adds the field and shows it in the
page and in print. Session 19 adds the slide show, and Session 20
video.

The field is data, not authored HTML: the renderer builds every
element itself, titles and captions are plain text, and the
sanitizer's list does not change. The field carries no value, as an
`html-block` carries none. The renderer stays one file with no
dependency, and the `postMessage` protocol stays at version 1.

> **For the person:** three choices are made here, and each can be
> changed before the session starts.
>
> - An image's `src` is an `https:` address, a `data:` address of a
>   PNG, JPEG, GIF or WebP image, or a relative address. A relative
>   address is resolved against the renderer's page, not against the
>   form file: a browser gives a page no way to read the files beside
>   one it was handed. A form opened from a folder therefore carries
>   its images as `data:` or `https:`.
> - `alt` is required and not empty. A mockup is never decoration.
> - `sha256` is optional and the renderer does not check it. It is
>   kept in what is saved and submitted, so a host that signs a
>   response has on record which image the person was shown.

1. Register.
2. In `schemas/form-schema.json`, add the field type `walkthrough`
   beside `html-block`: `fieldId`, `fieldLabel`, `fieldType`, and
   `steps`, an array of at least one step, with `visible` and
   `visibleWhen` as the other fields have them. A step requires
   `stepId` (an identifier, each once in its field), `title` (plain
   text, not empty) and `image`, and may have `caption` (plain text).
   An `image` requires `src` and `alt` and may have `sha256` (64 lower
   case hexadecimal digits). No other property is allowed at any
   level. Every existing file still validates. In
   `tests/schema.spec.js`, small forms built in the test show that a
   full field validates, and that a step with no `alt`, two steps with
   one `stepId`, and an unknown property are each refused.
3. In `renderer/index.html`, show the field where it stands: its
   label, then the steps in order, each with its number, its title,
   its image and its caption, the images no wider than the form. An
   `src` that is not one of the three kinds above is not loaded: the
   step shows its `alt` and a message, and the form still opens. An
   image that fails to load does the same. The validation core skips
   the field, as it skips an `html-block`, and what it returns for
   every existing form does not change. Saving, and marking complete,
   keep the field unchanged. In print, every step is shown in order
   with its title and caption, and an image is not cut by a page
   break where it fits on a page.
4. Add `renderer/samples/walkthrough.form.json`, listed the way the
   other samples are, with three or four steps and a question after
   them. Its images are screenshots of the renderer's own samples,
   taken with Playwright, saved as PNG under `renderer/samples/media/`
   at no more than 200 KB each, and named by relative address.
5. Add `tests/walkthrough.spec.js`: the steps are shown in order with
   their titles, captions and `alt`; an `src` beginning `javascript:`,
   and one beginning `data:text/html`, are not loaded and nothing
   runs; a title holding markup is shown as text; the field is still
   in the file after **Save** and in `renderer.submitted`, with
   `sha256` unchanged; a `visibleWhen` hides and shows it. In
   `tests/print-and-archive.spec.js`, every step of the sample is in
   the printed page. The new sample passes `tests/wcag-checks.spec.js`
   and `tests/a11y.spec.js` as every sample does.
6. Update the documents: `schemas/README.md` gains the field, with an
   example and the three kinds of `src`; `README.md`, "Writing a
   form", says when an AI author uses it, and that it writes `alt`
   for what the image shows; `docs/form-author-guide.md` says the
   same for a person; `docs/accessibility-conformance.md` names the
   field under the criteria it touches.

This session changes layout, so it runs the suite in the Linux
container with Podman before it reports, as
`docs/planning/lessons-learned.md` says.

No release session is planned. Nothing is published to a package feed.
The tag follows Session 20.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with `tests/walkthrough.spec.js` and the schema, print and
accessibility tests passing in all three engines, and the container
run passing; after the framework pushes, `gh run list` shows the
workflow green on the pushed commit.

### Session 19: The slide show, and questions that point at a step

Asked for by the person, with Session 18. The steps of a `walkthrough`
open in a slide show over the page, which can fill the screen and can
play by itself, and a question can say which step it is about, so that
an answer is given step by step and not about the workflow as a whole.

The slide show is the page's own: a `<dialog>` element, no library.
Nothing moves until the person starts it.

> **For the person:** a browser fills the screen only where it lets a
> page do so. Safari on an iPhone does not, and a renderer embedded in
> another page needs that page's leave (`allow="fullscreen"` on its
> frame). Where it cannot, the button is not shown, and the slide show
> still covers the window.

1. Register.
2. In `renderer/index.html`, each step's image, and a **View as slide
   show** button on the field, open the slide show at that step. It
   shows one step at a time with its number out of the total, its
   title, its image as large as fits, and its caption. It has Previous
   and Next buttons, the Left and Right arrow keys, Home and End, and
   Close, with Escape. Focus moves into it when it opens, stays in it,
   and returns to what opened it. A change of step is announced to a
   screen reader with the step's number and title.
3. Add **Play** and **Full screen**. Play moves to the next step every
   few seconds, stops at the last, and is a button that shows whether
   it is playing; any use of Previous, Next or a key pauses it. It
   never starts by itself, and a person who asks the system for
   reduced motion gets no transition between steps. Full screen uses
   the Fullscreen API on the dialog, and its button is shown only
   where `document.fullscreenEnabled` says the page may.
4. In `schemas/form-schema.json`, every field that takes an answer may
   have `aboutStep`: the `fieldId` of a `walkthrough` and a `stepId`
   in it. The renderer shows beside the question a button naming the
   step by its number and title, which opens the slide show there. An
   `aboutStep` that names no such field or step shows no button, and
   the form still opens. The validation core ignores it. The sample of
   Session 18 gains a question for each of two steps.
5. Add `tests/walkthrough-slideshow.spec.js`: opening from an image
   and from the button; every key; focus on open and on close; Play
   advances, stops at the last step, and is paused by a key; the
   reduced-motion setting; the Full screen button absent where the
   page may not; an `aboutStep` button opens its step, and a broken
   one shows none. `tests/schema.spec.js` gains `aboutStep`. The open
   slide show passes the checks of `tests/wcag-checks.spec.js` for
   contrast, focus indicator and keyboard order.
6. Update the documents: `schemas/README.md` gains `aboutStep`;
   `renderer/README.md` says what an embedding page must allow for
   Full screen; `docs/accessibility-conformance.md` gains the slide
   show under 2.1.1, 2.1.2, 2.2.2 and 2.4.3, with a line in the manual
   checklist for a screen reader's pass through it.

This session changes focus and keyboard behaviour, so it runs the
suite in the Linux container with Podman before it reports.

No release session is planned. Nothing is published to a package feed.
The tag follows Session 20.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with `tests/walkthrough-slideshow.spec.js` passing in all three
engines, and the container run passing; after the framework pushes,
`gh run list` shows the workflow green on the pushed commit.

### Session 20: A step can be a screen recording

Asked for by the person, with Session 18. A step of a `walkthrough`
may be a recording of the screen in place of an image. The recording
is never inside the form file: the step names where it is, and the
page plays it in place, with the browser's own controls.

> **For the person:** three choices are made here.
>
> - A recording's `src` is an `https:` address or a relative one, and
>   never `data:`. Its type is MP4 or WebM.
> - A recording needs a `description`: what it shows, step by step, in
>   plain text. That is its text alternative, and it is what a printed
>   or offline copy has in place of the recording.
> - There is no player from another site, and no frame: a recording on
>   a video site is linked to from a caption, not played in the form.

1. Register.
2. In `schemas/form-schema.json`, a step has exactly one of `image`
   and `video`. A `video` requires `src`, `contentType` (`video/mp4`
   or `video/webm`), `description` (plain text, not empty) and
   `poster`, an image as Session 18 defines one, and may have `sha256`
   and `captions`, the address of a WebVTT file with its language.
   `tests/schema.spec.js` shows a full step validating, and a step
   with both, with neither, and with no `description`, each refused.
3. In `renderer/index.html`, a video step shows its poster with a play
   mark in the page, and plays in the slide show in a `<video>`
   element with controls, `preload="metadata"` and its captions track
   where it has one. It never plays by itself. Play, of Session 19,
   stops at a video step until the person moves on, and leaving the
   step pauses the recording. The description is shown under it,
   always. An `src` of another kind, or a recording that fails to
   load, shows the poster, the description and a message. In print,
   the step shows its poster, its description and the recording's
   address.
4. The sample gains one video step: a WebM of a few seconds, recorded
   with Playwright from the renderer's own sample, under 1 MB, in
   `renderer/samples/media/`. Add to `tests/walkthrough.spec.js` and
   `tests/walkthrough-slideshow.spec.js`: the poster and description
   in the page; the recording plays in the slide show, is paused on
   leaving the step, and does not start by itself; Play stops at it; a
   `data:` address is not loaded; the printed page has the description
   and the address.
5. Update the documents: `schemas/README.md`, `README.md` and
   `docs/form-author-guide.md` gain the video step, with what a
   description is for; `docs/accessibility-conformance.md` gains it
   under 1.2.1 and 1.4.2.

This session changes layout, so it runs the suite in the Linux
container with Podman before it reports.

No release session is planned. Nothing is published to a package feed.
Tracker pins a git tag, so after this session closes and the workflow
is green, the person tags the commit and pushes the tag:

    git tag -a renderer-v1.3.0 -m "Renderer 1.3.0: walkthrough field, slide show, aboutStep, video steps; postMessage protocol version 1"
    git push origin renderer-v1.3.0

The version is a minor one: every existing form still loads, and the
protocol does not change.

**Shown to work by:** the run of record (the `node` suite, `npm test`),
with the walkthrough tests passing in all three engines, and the
container run passing; after the framework pushes, `gh run list` shows
the workflow green on the pushed commit.
