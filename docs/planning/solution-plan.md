# Solution plan

> Derived from [`brief.md`](brief.md): convert this repository from the
> old dabbler-ai-orchestration framework to the new one, then make it
> ready for production, with the form hosted on GitHub.

## The repository as found

A static, single-file form renderer, `renderer/index.html`, with sample
`.form.json` files in `renderer/samples/`, and the JSON Schema those files
follow in `schemas/form-schema.json`. There is no build step. The tests
are Playwright + axe-core specs in `tests/*.spec.js`. `npm test` runs them
headless in Chromium against an `http-server` started by
`playwright.config.js`. The GitHub repository is private and has no CI
or Pages site. The old dabbler-ai-orchestration assets are all still in
the tree: the Python `ai-router/`, `docs/ai-led-session-workflow.md`,
`docs/session-sets/`, the per-session scripts in `scripts/`, and the old
engine bootstraps in `CLAUDE.md`, `AGENTS.md` and `GEMINI.md`. These are
the plan's givens: the renderer stays one HTML file and the tests stay
Playwright.

## 1. Fit the test suite to the Playwright specs

**What changes:** `dabbler.yaml`'s `node` suite keeps `npm test` as its
command. It gains `test_roots: [tests]` and `test_glob: "*.spec.js"`
(today's glob is `*.test.ts`, which matches nothing). `covers` narrows to
`renderer/`, `schemas/`, `tests/`, `playwright.config.js` and
`package.json`. The suite runs whole, because the specs are named after
features, not after the one renderer file.

**Who declares it:** Session 3, the first work session. Sessions 1 and 2
may not touch `dabbler.yaml`.

**How it is shown to work:** `dabbler affected` names the suite for a
change to `renderer/index.html`, and the run of record runs `npm test`
green.

## 2. Retire the old framework

**What changes:**
- **Deleted:** `ai-router/`, `docs/ai-led-session-workflow.md` and
  `docs/session-sets/`. Git history keeps them.
- **Deleted from `scripts/`:** the per-session scripts
  (`generate-change-log.py`, `log-session-2-steps.py`, `session3-*.py`,
  `verify-session-2-sanitized-html.py`, `setup-venv.*`,
  `manual-review-screenshots.js` and `manual-review-output/`).
  `update-dompurify.ps1` and `update-dompurify.sh` stay.
- **Edited:**
  - `CLAUDE.md`, `AGENTS.md` and `GEMINI.md` lose the old bootstrap
    sections outside the managed body.
  - `.gitignore` loses the router lines.
  - References to the old framework are fixed in `README.md`,
    `docs/planning/*.md` and the comment in
    `tests/access-code-gate.spec.js`.

**How it is shown to work:** a search of tracked files finds no live
reference to `ai-router`, `ai-led-session-workflow` or `session-sets`,
except in archived history (`rework-proposal.md`,
`lessons-learned-archive.md`). `npm test` stays green.

## 3. Continuous integration

**What changes:** a new `.github/workflows/ci.yml` runs on every push and
pull request to `master`. It runs `npm ci`,
`npx playwright install --with-deps chromium` and `npm test`.

**How it is shown to work:** the workflow file parses, and the run on the
pushed commit is green (`gh run list`).

## 4. Host the renderer on GitHub Pages

**What changes:** a deploy job in `.github/workflows/ci.yml` publishes
`renderer/` to GitHub Pages after the tests pass on `master`.
The site is served at the custom domain `formapp.darndestdabbler.org`,
from the domain root, so the renderer has an origin of its own rather
than sharing `darndestdabbler.github.io` with other project sites.
`README.md` gains the public URL, `https://formapp.darndestdabbler.org/`,
and drops its local-only quick start for end users. The `$id` in
`schemas/form-schema.json` is an identifier and stays as it is.

**Prerequisites for the person:** the repository is private, and GitHub
Pages on a private repository needs a paid plan. The site is public
either way. Before this session runs, the person:

- makes the repository public (or confirms a paid plan);
- adds a `CNAME` record for `formapp` pointing to
  `darndestdabbler.github.io` at the domain's DNS host (DreamHost);
- sets Pages to deploy from GitHub Actions, sets the custom domain to
  `formapp.darndestdabbler.org`, and enforces HTTPS once the
  certificate is issued.

`darndestdabbler.org` is already verified for GitHub Pages on the
account, so no new verification record is needed.

**How it is shown to work:** `https://formapp.darndestdabbler.org/`
serves `index.html` over HTTPS and loads
`?sample=samples/simple-contact.form.json`.

## 5. Harden the renderer for public hosting

**What changes:** today the `?sample=` loader in `renderer/index.html`
fetches any URL. That lets anyone link to the hosted renderer with a
form served from their own site. The loader is changed to accept only a
relative, same-origin path under `samples/`. Anything else gets the
existing "Sample load failed" state.

**How it is shown to work:** a new test in `tests/open-and-save.spec.js`
loads `?sample=` with an absolute cross-origin URL and with a `../`
path, and both are rejected. The existing sample-loading tests still
pass.

## 6. Say the renderer is for AI-authored forms, and point AI to how

**What changes:** Form App has two kinds of user: an AI that writes a
custom `.form.json` to collect structured feedback, and the people who
each fill in their own copy, save it locally and tell the AI they are
done. A person may stand between them, such as a developer who shares
the file by OneDrive or email; that person gives explicit instructions
for getting the form and sending it back. The renderer's landing page (the empty state in
`renderer/index.html`) becomes a welcome for those people, in the
person's own wording, and the app names itself "Form App". A smaller
note for AI links to a "For AI agents" section of `README.md` on GitHub, which
links the schema (`schemas/form-schema.json` on GitHub) and the
samples. The pattern is the one `darndestdabbler/uat-checklist-editor`
uses: its README's "For AI Agents" section and schema link.

The statement and the link are static HTML in the empty state, not
added by script, so an AI that fetches the hosted page reads them.

**How it is shown to work:** a test in `tests/smoke.spec.js` finds the
statement and the link (its `href` pointing at the README section) in
the empty state, and the a11y suite still passes on the empty state.

## Release

No release session is planned. Nothing is published to a package feed:
production is the GitHub Pages deployment from `master`, made by the
workflow in change 4.
