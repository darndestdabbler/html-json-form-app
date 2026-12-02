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
