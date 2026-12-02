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
