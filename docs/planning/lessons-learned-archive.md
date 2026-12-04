# Lessons Learned — Archive

> **Purpose:** Preserve lessons that were active in `lessons-learned.md`
> at one point but have become unreachable in this repo's current
> direction. Most entries here are UAT-checklist-specific lessons
> retired by the `repo-rework` session set (2026-05-18) when UAT
> responsibility moved to sibling repos (`uat-checklist-editor` and
> `dabbler-uat-dsl`). Entries are preserved verbatim — they are not
> deleted, only moved — so the historical record survives without
> polluting the active list.
>
> See `docs/planning/rework-proposal.md` v2 §3f for the move rationale
> and the list of lessons that stayed active.

---

## UAT Checklist Files Must Match The Editor Contract

- **Archived:** 2026-05-18 by `repo-rework` Session 3. UAT-checklist
  responsibility moved to the `uat-checklist-editor` sibling repo.
- **Context:** Human-executed UAT checklist preparation
- **Failure or friction:** A custom checklist JSON shape was created even
  though the intended reviewer workflow depended on the checklist editor.
- **Lesson:** UAT checklist files should use the checklist editor schema from
  the start so the human can open, execute, and save results inline without a
  conversion pass later.
- **Action for future sessions:** When preparing human UAT assets, generate the
  JSON directly against the checklist-editor schema and point the human to the
  editor URL in the handoff message.

## Pending Human UAT Must Be Called Out Explicitly

- **Archived:** 2026-05-18 by `repo-rework` Session 3. UAT-checklist
  responsibility moved to the `uat-checklist-editor` sibling repo.
- **Context:** Sessions that prepare a UAT checklist for later human review
- **Failure or friction:** A checklist can exist in the repo without an
  unmistakable handoff, making it easy for the human to miss that the next move
  belongs to them.
- **Lesson:** When UAT is waiting on the human, the handoff must stand out and
  clearly say that progress is paused pending human review unless the human
  overrides it.
- **Action for future sessions:** In the closeout message, name the checklist
  path, link the checklist editor, state that the AI is waiting for the human,
  and offer only low-risk optional side work.

## Human UAT Must Not Be The First Discovery Point For Broken Controls

- **Archived:** 2026-05-18 by `repo-rework` Session 3. UAT-checklist
  responsibility moved to the `uat-checklist-editor` sibling repo. The
  underlying discipline (basic operability defects must be caught by
  automation, not by manual review) survives as the new
  `Manual Review For Visual And Trust-Sensitive Output Changes`
  Principle in `project-guidance.md`.
- **Context:** Full-application UAT uncovered interactive controls that did
  not behave as a human reviewer expected — navigation elements, toggles,
  conditional sections, and reload/refresh behavior.
- **Failure or friction:** Automation had proved some outcomes and surface
  reachability, but it had not comprehensively proved that the same
  interactive controls worked through the real user path.
- **Lesson:** Basic operability defects should be caught before UAT by a mix of
  unit tests, DOM-level tests, and browser automation that explicitly
  exercises the real controls.
- **Action for future sessions:** Before asking the human to run UAT on a UI
  workflow, ensure that the supported buttons, toggles, conditional fields,
  validation messages, and save-and-reload behaviors already have automated
  coverage.

## UAT Checklists Must Include Explicit Test Data And Search Terms

- **Archived:** 2026-05-18 by `repo-rework` Session 3. UAT-checklist
  responsibility moved to the `uat-checklist-editor` sibling repo.
- **Original entry was already collapsed to a reference into
  `project-guidance.md` → Conventions → Human UAT And Checklist Editor.
  That convention block has been removed by the rework, so the
  original entry is preserved here in full.**
- **Context:** Human-executed UAT where checklist items asked the reviewer to
  use search or filter controls without specifying what to search for.
- **Failure or friction:** The reviewer does not know the seeded test data
  and should not have to guess or explore to find usable inputs.
- **Lesson:** UAT checklists should include concrete search terms, filter
  values, sample filenames, field values, and other test data the reviewer
  needs so they can execute each step without prerequisite investigation.
- **Action for future sessions:** When generating human-UAT checklists,
  include specific examples in the HumanAction field for any step that
  involves searching, filtering, loading a sample, or selecting by name.
  Reference the seed data source if the reviewer needs to find additional
  examples.

## Every UAT Checklist Item Must Be Pre-Tested In Playwright Before The Human Runs The Checklist

- **Archived:** 2026-05-18 by `repo-rework` Session 3. UAT-checklist
  responsibility moved to the `uat-checklist-editor` sibling repo. The
  underlying discipline (E2E must precede manual review) survives as
  the testing-hierarchy ordering plus the new manual-review principle
  in `project-guidance.md`.
- **Context:** Human UAT runs where the checklist was handed off without an
  accompanying Playwright suite that drove each item's steps end-to-end.
- **Failure or friction:** The human discovered multiple blocking defects on
  the first pass — uncaught console errors the moment a view rendered,
  controls that gated access to the very content the checklist wanted to
  evaluate, disabled buttons that should have been enabled, missing data in
  populated lists. Every one of those defects is something a Playwright test
  with the same steps and same parameters would have caught during the
  session that shipped the feature.
- **Lesson:** A UAT checklist is a human-judgment layer, not an operability
  gate. Handing the human a checklist without first proving the steps run
  end-to-end in an automated browser test inverts the testing hierarchy:
  the human becomes the first automation pass. That's slow, frustrating,
  and it burns goodwill. Every checklist item must have a Playwright test
  that drives the same steps with the same parameters before the checklist
  is committed and the human is notified. For aesthetic/judgment items,
  the Playwright test still exercises the sequence and asserts a reachable
  live state so the human is rendering judgment on a verified-live UI, not
  debugging exceptions.
- **Action for future sessions:** Before committing a UAT checklist, run
  `route(task_type="uat-coverage-review")` on the checklist + Playwright
  file pair and confirm VERIFIED. If it returns mismatches, fix them
  before notifying the human.

---

End of archive.
