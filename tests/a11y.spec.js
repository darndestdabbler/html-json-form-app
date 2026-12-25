// @ts-check
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const {
  expectFocusIndicatorContrast,
  expectInputBoundaryContrast,
  measureInputBoundaryContrast,
  _internal: { relativeLuminance, contrastRatio, parseCssColor, composite },
} = require('./utils/focus-contrast');

// Inputs whose boundary SC 1.4.11 covers: everything the renderer borders.
// Native checkboxes and radios are drawn by the browser, unrestyled, so the
// criterion exempts them.
const BOUNDARY_INPUTS = ':is(input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]), select, textarea, [contenteditable="true"])';

// Measures the boundary of every input in every tab of the open form: with
// no tab chosen, then with each tab of each tab list selected in turn; in
// each view at load and again after each field has been left, so error
// states show. Returns the inputs below the minimum, and how many were
// measured.
async function everyInputBoundary(page, minContrast = 3) {
  const failures = [];
  let measured = 0;
  const measureVisible = async (view) => {
    const controls = page.locator(`${BOUNDARY_INPUTS}:visible:not(:disabled)`);
    const count = await controls.count();
    for (let index = 0; index < count; index += 1) {
      const result = await measureInputBoundaryContrast(page, controls.nth(index));
      measured += 1;
      if (result.contrast + 1e-6 < minContrast) {
        failures.push(`${view}: ${result.id ? `#${result.id}` : `<${result.tagName.toLowerCase()}>`} border ${result.borderColor} on ${result.surround} is ${result.contrast.toFixed(2)}:1`);
      }
    }
  };
  const showErrors = async () => {
    const fields = page.locator(`#form-sections ${BOUNDARY_INPUTS}:visible:not(:disabled)`);
    const count = await fields.count();
    for (let index = 0; index < count; index += 1) {
      await fields.nth(index).focus();
      await fields.nth(index).blur();
    }
  };

  const tabs = page.locator('#form-sections [role="tab"]');
  const tabCount = await tabs.count();
  for (let view = -1; view < tabCount; view += 1) {
    let label = 'as loaded';
    if (view >= 0) {
      const tab = tabs.nth(view);
      label = `tab "${(await tab.textContent() || '').trim()}"`;
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
    }
    await measureVisible(label);
    await showErrors();
    await measureVisible(`${label}, fields left`);
  }
  return { failures, measured };
}

// Every sample is scanned: the list is read from the directory, as
// tests/schema.spec.js reads it, so a new sample is covered without an edit.
const SAMPLES_DIR = path.resolve(__dirname, '..', 'renderer', 'samples');
const SAMPLES = fs.readdirSync(SAMPLES_DIR).filter((name) => name.endsWith('.form.json')).sort();

// The WCAG 2.0 and 2.1 Level A and AA rule sets. Nothing else narrows the scan:
// no rule is disabled and no element is excluded.
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

// Samples that exist to fail a rule. Each is scanned too, and must fail on
// exactly the rules named here and on nothing else.
const DELIBERATELY_FAILING = {
  'contrast-failing.form.json': {
    rules: ['color-contrast'],
    reason: 'Its brand palette fails contrast on purpose, to prove the renderer warns the author and still loads the form.',
  },
};

// A result axe cannot decide (incomplete) fails the gate unless it is listed
// here by rule and target, with the reason and how it was checked instead.
// Empty: every result on every scanned state is decided by axe.
/** @type {{ rule: string, target: string, reason: string, checkedBy: string }[]} */
const INCOMPLETE_CHECKED_ELSEWHERE = [];

const TOPBAR_ACTION_BUTTON_IDS = {
  open: 'open-button',
  save: 'save-button',
  markComplete: 'mark-complete-button',
};

const consoleErrorsByPage = new WeakMap();
const expectedConsoleErrorsByPage = new WeakMap();

// Console errors a sample causes on purpose, by sample. xss-regression carries
// <img src="x"> so the sanitizer's handling of a broken image is exercised;
// the browser reports the failed fetch as a console error.
const EXPECTED_CONSOLE_ERRORS = {
  'xss-regression.form.json': [/Failed to load resource: .*404/],
};

function samplePath(sampleName) {
  return path.resolve(__dirname, '..', 'renderer', 'samples', sampleName);
}

async function openFormWithFallback(page, filePath, triggerSelector = '#open-button') {
  expectedConsoleErrorsByPage.set(page, EXPECTED_CONSOLE_ERRORS[path.basename(filePath)] || []);
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator(triggerSelector).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

async function trackConsoleErrors(page) {
  const consoleErrors = [];
  consoleErrorsByPage.set(page, consoleErrors);
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  await page.addInitScript(() => {
    delete window.showOpenFilePicker;
    delete window.showSaveFilePicker;
  });

  await page.goto('/index.html');
}

async function assertNoConsoleErrors(page) {
  const expected = expectedConsoleErrorsByPage.get(page) || [];
  const consoleErrors = (consoleErrorsByPage.get(page) || [])
    .filter((text) => !expected.some((pattern) => pattern.test(text)));
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
}

async function focusedFieldDescriptor(page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!active) {
      return null;
    }
    const fieldEl = active.closest('.field');
    if (!fieldEl) {
      return { tagName: active.tagName, id: active.id || null, fieldId: null };
    }
    return {
      tagName: active.tagName,
      id: active.id || null,
      fieldId: fieldEl.dataset.fieldId || null,
      sectionId: fieldEl.dataset.sectionId || null,
      tabId: fieldEl.dataset.tabId || null,
      rowIndex: fieldEl.dataset.rowIndex || null,
    };
  });
}

async function focusFirstControlInField(page, fieldSelector) {
  const focusable = page.locator(fieldSelector).locator('input, select, textarea, button').first();
  await focusable.focus();
  return focusable;
}

// Walk Tab presses until exactly `expectedOrder.length` distinct fieldIds
// have been visited, deduping consecutive entries with the same fieldId (so
// intra-field tab cycling on segmented inputs like <input type="date">
// collapses to one entry).
async function visitedFieldIdsViaTab(page, expectedOrder, maxSteps = 80) {
  const visited = [];
  const initial = await focusedFieldDescriptor(page);
  visited.push(initial?.fieldId ?? null);

  for (let step = 0; step < maxSteps && visited.length < expectedOrder.length; step += 1) {
    await page.keyboard.press('Tab');
    const descriptor = await focusedFieldDescriptor(page);
    const fieldId = descriptor?.fieldId ?? null;
    if (visited[visited.length - 1] !== fieldId) {
      visited.push(fieldId);
    }
  }

  return visited;
}

function describeNodes(nodes) {
  return nodes.map((n) => n.target.join(' ')).join('; ');
}

// Runs axe under the WCAG A/AA tags and returns what the strict gate refuses:
// every violation, whatever its impact, and every incomplete node that is not
// listed in INCOMPLETE_CHECKED_ELSEWHERE.
async function strictAxeFindings(page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const violations = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    targets: describeNodes(v.nodes),
  }));
  const incomplete = [];
  for (const result of results.incomplete) {
    for (const node of result.nodes) {
      const target = node.target.join(' ');
      const listed = INCOMPLETE_CHECKED_ELSEWHERE.some((entry) => entry.rule === result.id && entry.target === target);
      if (!listed) {
        const why = [...node.any, ...node.all, ...node.none].map((check) => check.message).join(' / ');
        incomplete.push({ rule: result.id, target, why });
      }
    }
  }
  return { violations, incomplete };
}

function formatFindings(label, { violations, incomplete }) {
  const lines = [
    ...violations.map((v) => `  - violation ${v.rule} [${v.impact}]: ${v.help} — targets: ${v.targets}`),
    ...incomplete.map((i) => `  - incomplete ${i.rule} at ${i.target}: ${i.why}`),
  ];
  return lines.length ? `axe-core strict gate refused ${label}:\n${lines.join('\n')}` : '';
}

// The strict gate: no violation of any impact, and no undecided result that
// the spec has not named as checked another way.
async function expectAxeClean(page, label) {
  const findings = await strictAxeFindings(page);
  const message = formatFindings(label, findings);
  expect(findings.violations, message).toEqual([]);
  expect(findings.incomplete, message).toEqual([]);
}

test.describe('axe-core a11y scan', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('has samples to scan', () => {
    expect(SAMPLES.length).toBeGreaterThan(0);
  });

  for (const sampleName of SAMPLES.filter((name) => !DELIBERATELY_FAILING[name])) {
    test(`axe-core scan: ${sampleName}`, async ({ page }) => {
      await openFormWithFallback(page, samplePath(sampleName));
      await expect(page.locator('#form-sections')).toBeVisible();

      await expectAxeClean(page, sampleName);
    });
  }

  for (const [sampleName, expected] of Object.entries(DELIBERATELY_FAILING)) {
    test(`axe-core scan: ${sampleName} fails on ${expected.rules.join(', ')} alone, and warns`, async ({ page }) => {
      await openFormWithFallback(page, samplePath(sampleName));
      await expect(page.locator('#form-sections')).toBeVisible();

      const findings = await strictAxeFindings(page);
      const message = formatFindings(sampleName, findings);
      const failedRules = [...new Set(findings.violations.map((v) => v.rule))].sort();
      expect(failedRules, `${expected.reason}\n${message}`).toEqual([...expected.rules].sort());
      expect(findings.incomplete, message).toEqual([]);

      // The author is told: the renderer's brand-contrast warning shows.
      await expect(page.locator('#validation-summary')).toHaveClass(/has-warnings/);
      await expect(page.locator('#validation-summary-headline')).toContainText('Brand contrast');
    });
  }

  test('axe-core scan: follow-up-review.form.json with Needs attention on', async ({ page }) => {
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const attention = page.locator('#navigation-pane .nav-filter-button[data-filter="attention"]');
    await attention.click();
    await expect(attention).toHaveAttribute('aria-pressed', 'true');

    await expectAxeClean(page, 'follow-up-review.form.json (Needs attention)');
  });
});

// The states a person reaches, each reached through the controls a person
// uses and each held to the same strict gate as a form on load.
test.describe('axe-core scans of the states a person reaches', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('axe-core state: the welcome page before a form is opened', async ({ page }) => {
    await expect(page.locator('#empty-state')).toBeVisible();
    await expectAxeClean(page, 'welcome page');
  });

  test('axe-core state: the access code gate before it is unlocked, and after a wrong code', async ({ page }) => {
    await openFormWithFallback(page, samplePath('access-coded-sample.form.json'));
    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expectAxeClean(page, 'access code gate (locked)');

    await page.locator('#access-code-input').fill('definitely-wrong-value');
    await page.locator('#access-code-unlock-button').click();
    await expect(page.locator('#access-code-gate-status')).toHaveText('That code did not match.');
    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expectAxeClean(page, 'access code gate (after a wrong code)');
  });

  test('axe-core state: a form with its validation errors and summary showing', async ({ page }) => {
    await openFormWithFallback(page, samplePath('branded-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    // Leave the required name empty and give an email that is not one; the
    // errors show as each field is left, as they do for a person.
    const name = page.locator('.field[data-field-id="full-name"] input');
    const email = page.locator('.field[data-field-id="email-address"] input');
    await name.focus();
    await page.keyboard.press('Tab');
    await email.fill('not-an-email');
    await page.keyboard.press('Tab');

    await expect(page.locator('.field-error:visible').first()).toBeVisible();
    await expect(page.locator('#validation-summary')).toBeVisible();
    await expectAxeClean(page, 'branded-contact.form.json (validation errors)');
  });

  test('axe-core state: the pre-fill issues panel', async ({ page }) => {
    await openFormWithFallback(page, samplePath('broken-prefill.form.json'));
    await page.locator('#prefill-issues-badge').click();
    await expect(page.locator('#prefill-issues')).toBeVisible();
    await expect(page.locator('#prefill-issues .prefill-issues-button').first()).toBeFocused();
    await expectAxeClean(page, 'broken-prefill.form.json (pre-fill issues panel)');
  });

  test('axe-core state: each tab of a tabbed section', async ({ page }) => {
    await openFormWithFallback(page, samplePath('employee-onboarding.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const tabs = page.locator('#section-onboarding-details .tab-button');
    const count = await tabs.count();
    expect(count).toBeGreaterThan(1);
    for (let index = 0; index < count; index += 1) {
      const tab = tabs.nth(index);
      await tab.click();
      await expect(tab).toHaveAttribute('aria-selected', 'true');
      await expectAxeClean(page, `employee-onboarding.form.json (tab ${await tab.getAttribute('data-tab-id')})`);
    }
  });

  test('axe-core state: a repeating section after Add Row', async ({ page }) => {
    await openFormWithFallback(page, samplePath('expense-report.form.json'));
    const section = page.locator('#section-expense-lines');
    // Count the rows only once the section has rendered: Firefox lets the
    // count run before the form is drawn, which counted none.
    await expect(section.getByRole('button', { name: 'Add Row' })).toBeVisible();
    const rowsBefore = await section.locator('.field[data-field-id="expense-date"]').count();
    await section.getByRole('button', { name: 'Add Row' }).click();
    await expect(section.locator('.field[data-field-id="expense-date"]')).toHaveCount(rowsBefore + 1);
    await expectAxeClean(page, 'expense-report.form.json (after Add Row)');
  });

  test('axe-core state: a form marked complete', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    const markComplete = page.locator('#mark-complete-button');
    await expect(markComplete).toBeEnabled();
    const downloadPromise = page.waitForEvent('download');
    await markComplete.click();
    await downloadPromise;
    await expect(page.locator('#status-pill')).toHaveAttribute('data-status', 'submitted');
    // Scanned while it still fades in, the save toast has less contrast than a
    // person reads it with.
    await expect(page.locator('#save-toast')).toHaveText('Saved and marked submitted.');
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
    await expectAxeClean(page, 'simple-contact.form.json (marked complete)');
  });

  test('axe-core state: the narrow layout with Jump to Section open', async ({ page }) => {
    await page.setViewportSize({ width: 430, height: 932 });
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    const jump = page.locator('#jump-select');
    await expect(page.locator('#mobile-jump')).toBeVisible();

    // A native select's option list is drawn by the browser, outside the
    // page; the page state a person is in while choosing is the control
    // focused, which is scanned, then a section chosen with it.
    await jump.focus();
    await expect(jump).toBeFocused();
    await expectAxeClean(page, 'follow-up-review.form.json (narrow, Jump to Section focused)');

    const target = await jump.locator('option').nth(1).getAttribute('value');
    await jump.selectOption(target || '');
    await expectAxeClean(page, 'follow-up-review.form.json (narrow, after Jump to Section)');
  });
});

test.describe('Region-level focus and tab order', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('standard section: Tab visits fields in declared fieldId order', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const expectedOrder = ['full-name', 'email-address', 'phone-number', 'message'];

    await focusFirstControlInField(
      page,
      '#section-contact-details .field[data-field-id="full-name"]',
    );

    const visited = await visitedFieldIdsViaTab(page, expectedOrder);
    expect(visited).toEqual(expectedOrder);
  });

  test('repeating section: Tab visits row fields in declared fieldId order; add/remove row reachable outside primary sequence', async ({ page }) => {
    await openFormWithFallback(page, samplePath('expense-report.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const expectedRowOrder = ['expense-date', 'expense-category', 'amount', 'notes'];

    await focusFirstControlInField(
      page,
      '#section-expense-lines .field[data-section-id="expense-lines"][data-row-index="0"][data-field-id="expense-date"]',
    );

    const visited = await visitedFieldIdsViaTab(page, expectedRowOrder, 80);
    expect(visited).toEqual(expectedRowOrder);

    const expenseSection = page.locator('#section-expense-lines');
    const addRow = expenseSection.getByRole('button', { name: 'Add Row' });
    const removeRow = expenseSection.getByRole('button', { name: 'Remove Row' });
    await expect(addRow).toBeVisible();
    await expect(removeRow).toBeVisible();
    await expect(addRow).toBeEnabled();

    const addRowReachable = await addRow.evaluate((btn) => btn.tabIndex >= 0 && !btn.hasAttribute('disabled'));
    expect(addRowReachable).toBe(true);

    // Remove Row may be disabled when row count equals minRows, but the
    // button should still be in the tab order (tabIndex >= 0) so a keyboard
    // user can land on it once row count permits removal.
    const removeRowInTabOrder = await removeRow.evaluate((btn) => btn.tabIndex >= 0);
    expect(removeRowInTabOrder).toBe(true);
  });

  test('tabbed section: Tab visits active tab fields in declared fieldId order', async ({ page }) => {
    await openFormWithFallback(page, samplePath('employee-onboarding.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    // The fixture's saved configuration may activate any tab; the assertion
    // here is that within the active tab, tab traversal follows declared
    // fieldId order. Activate the personal-info tab explicitly so the test
    // is deterministic and exercises a tab that mixes input/email/date/radio.
    await page.locator('#section-onboarding-details .tab-button[data-tab-id="personal-info"]').click();
    await expect(page.locator('#section-onboarding-details .tab-button[data-tab-id="personal-info"]')).toHaveAttribute('aria-selected', 'true');

    const expectedOrder = ['first-name', 'last-name', 'personal-email', 'birth-date', 'preferred-contact'];

    await focusFirstControlInField(
      page,
      '#section-onboarding-details .field[data-tab-id="personal-info"][data-field-id="first-name"]',
    );

    const visited = await visitedFieldIdsViaTab(page, expectedOrder, 80);
    expect(visited).toEqual(expectedOrder);
  });
});

test.describe('Workflow-level focus', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('first interaction: tabbing past header chrome lands on the first field of the first visible section', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    await page.evaluate(() => {
      document.body.setAttribute('tabindex', '-1');
      document.body.focus();
    });

    let landedFieldId = null;
    for (let step = 0; step < 50; step += 1) {
      await page.keyboard.press('Tab');
      const insideFormSections = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active) {
          return false;
        }
        const sections = document.getElementById('form-sections');
        return Boolean(sections && sections.contains(active));
      });
      if (insideFormSections) {
        landedFieldId = (await focusedFieldDescriptor(page))?.fieldId;
        break;
      }
    }

    expect(landedFieldId).toBe('full-name');
    // NOTE: rework-proposal.md §5g says "first focusable element after the
    // topbar's Open / Save is the first field of the first visible section."
    // Document order also places #submitted-by-input and any topbar badges
    // between the topbar's Save button and #form-sections. This assertion
    // is intentionally framed as "first focusable INSIDE #form-sections" so
    // it stays robust regardless of header-chrome composition. The gated
    // variant (an accessCode input becomes the first focusable) is the
    // access-code-gate set's responsibility per the spec.
  });

  test('completed form: the top bar reaches Open Form, Save, then Mark Feedback as Complete by Tab', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    // simple-contact loads complete, so Mark Feedback as Complete is enabled
    // and focusable. The top bar is the one place to save and finish: there
    // is no action row after the form.
    await expect(page.locator(`#${TOPBAR_ACTION_BUTTON_IDS.markComplete}`)).toBeEnabled();

    await page.locator(`#${TOPBAR_ACTION_BUTTON_IDS.open}`).focus();

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe(TOPBAR_ACTION_BUTTON_IDS.save);

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe(TOPBAR_ACTION_BUTTON_IDS.markComplete);
  });
});

// Custom focus-ring contrast assertion. Supplements axe-core, which does not
// score the contrast of the focus indicator itself in the rule-set version
// pinned by this suite (per rework-proposal.md §5g and the session-2 spec).
test.describe('Focus-visibility custom contrast assertion', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  // Every kind of control the samples render, found from the samples
  // themselves: each visible, enabled control in the tab order (and each tab
  // of a tab list) is sorted into a kind by element, input type, class and
  // region, and the first of each kind has its focus ring measured (the ring
  // is styled per kind). Every input, select, textarea and editor in every
  // tab has its boundary measured, at load and with errors showing
  // (everyInputBoundary), since a field's state can change its border. The
  // wide layout shows the navigation pane; the narrow one shows Jump to
  // Section instead.
  for (const viewport of [{ width: 1280, height: 900 }, { width: 430, height: 932 }]) {
    for (const sampleName of SAMPLES) {
      test(`focus indicator and input boundary >= 3:1 on every kind of control at ${viewport.width}px — ${sampleName}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await openFormWithFallback(page, samplePath(sampleName));
        await expect(page.locator('#empty-state')).toBeHidden();

        const kinds = await page.evaluate(() => {
          const selector = 'a[href], button, input:not([type="hidden"]), select, textarea, [contenteditable="true"], [role="tab"]';
          const seen = new Set();
          for (const el of document.querySelectorAll(selector)) {
            const editable = el.isContentEditable && !el.hasAttribute('tabindex');
            const reachable = el.tabIndex >= 0 || editable || el.getAttribute('role') === 'tab';
            if (el.disabled || !reachable) continue;
            if (el.getClientRects().length === 0 || getComputedStyle(el).visibility === 'hidden') continue;
            const region = el.closest('#topbar') ? 'topbar'
              : el.closest('#navigation-pane, #mobile-jump') ? 'navigation'
                : el.closest('#prefill-issues, #validation-summary, #access-code-gate') ? 'panel' : 'form';
            const type = el instanceof HTMLInputElement ? `[type=${el.type}]` : '';
            const cls = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/)[0]}` : '';
            const kind = `${region}:${el.tagName.toLowerCase()}${type}${cls}`;
            if (!seen.has(kind)) {
              el.setAttribute('data-focus-kind', kind);
              seen.add(kind);
            }
          }
          return [...seen];
        });

        expect(kinds.length, `${sampleName} renders controls`).toBeGreaterThan(0);
        for (const kind of kinds) {
          await expectFocusIndicatorContrast(page, page.locator(`[data-focus-kind="${kind}"]`), { minContrast: 3 });
        }

        const boundaries = await everyInputBoundary(page);
        expect(boundaries.failures, `${sampleName}: input boundaries below 3:1`).toEqual([]);
      });
    }
  }

  test('input boundary check reaches inputs on a later tab (guard)', async ({ page }) => {
    // Guards everyInputBoundary against measuring only what shows at load:
    // a faint border on a field in the last tab must be reported.
    await page.setViewportSize({ width: 1280, height: 900 });
    await openFormWithFallback(page, samplePath('employee-onboarding.form.json'));
    await expect(page.locator('#empty-state')).toBeHidden();
    await page.addStyleTag({ content: '.field[data-field-id="tshirt-size"] select { border-color: #eeeeee !important; }' });

    const boundaries = await everyInputBoundary(page);
    expect(boundaries.failures.some((failure) => failure.includes('tshirt-size')),
      `faint border on the last tab should be reported; got ${JSON.stringify(boundaries.failures)}`).toBe(true);
  });

  test('input boundary >= 3:1 on every input in its error and AI-suggested states', async ({ page }) => {
    // Error and AI-suggested states recolour a field's border; measure every
    // input shown in each state.
    const measureEvery = async (selector, label) => {
      const controls = page.locator(selector);
      const count = await controls.count();
      expect(count, `${label}: inputs in that state`).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        await expectInputBoundaryContrast(page, controls.nth(index), { minContrast: 3 });
      }
    };
    const inputs = ':is(input:not([type="radio"]):not([type="checkbox"]):not([type="hidden"]), select, textarea, [contenteditable="true"]):visible';

    await page.setViewportSize({ width: 1280, height: 900 });
    await openFormWithFallback(page, samplePath('branded-contact.form.json'));
    await expect(page.locator('#empty-state')).toBeHidden();
    // Errors show as a person leaves each required field empty.
    const required = page.locator('#form-sections .field input[aria-required="true"]:visible, #form-sections .field input[required]:visible');
    const requiredCount = await required.count();
    for (let index = 0; index < requiredCount; index += 1) {
      await required.nth(index).focus();
      await required.nth(index).blur();
    }
    await measureEvery(`.field.is-invalid ${inputs}`, 'branded-contact errors');

    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#empty-state')).toBeHidden();
    await measureEvery(`.field.is-ai-suggested ${inputs}`, 'follow-up-review AI-suggested');
  });

  test('focus indicator >= 3:1 contrast for the navigation filter and the follow-up callout (follow-up-review)', async ({ page }) => {
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const all = page.locator('#navigation-pane .nav-filter-button[data-filter="all"]');
    const attention = page.locator('#navigation-pane .nav-filter-button[data-filter="attention"]');

    // The helper measures the ring against the first opaque background it
    // finds, starting at the element itself, so each filter button is
    // measured while it is the unpressed one of the pair.
    await expectFocusIndicatorContrast(page, attention, { minContrast: 3 });
    await attention.click();
    await expectFocusIndicatorContrast(page, all, { minContrast: 3 });

    const openCallout = page.locator('.field[data-field-id="service-summary"] .field-follow-up-action');
    await expect(openCallout).toHaveText('No change needed');
    await expectFocusIndicatorContrast(page, openCallout, { minContrast: 3 });

    const addressedCallout = page.locator('.field[data-field-id="iso-certified"] .field-follow-up-action');
    await expect(addressedCallout).toHaveText('Reopen');
    await expectFocusIndicatorContrast(page, addressedCallout, { minContrast: 3 });
  });
});

test.describe('Print-mode a11y', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  // 9pt ≈ 12px at 96 DPI (1pt = 1.333...px). The minimum print body text
  // size in §5g maps to 12px in CSS computed styles, which is what
  // getComputedStyle returns when emulateMedia({ media: 'print' }) is active.
  const PRINT_MIN_FONT_SIZE_PX = 12;

  for (const sampleName of SAMPLES) {
    test(`print: all visible #form-sections text >= 9pt (12px) — ${sampleName}`, async ({ page }) => {
      await openFormWithFallback(page, samplePath(sampleName));
      await expect(page.locator('#form-sections')).toBeVisible();
      await page.emulateMedia({ media: 'print' });

      const offenders = await page.evaluate((minFontSizePx) => {
        const formSections = document.getElementById('form-sections');
        if (!formSections) return [];
        const found = [];
        // Walk text nodes; skip whitespace-only nodes and any text whose
        // ancestor chain has display:none / visibility:hidden in print mode.
        const walker = document.createTreeWalker(formSections, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const text = (node.textContent || '').trim();
            if (!text) return NodeFilter.FILTER_REJECT;
            let el = node.parentElement;
            while (el && el !== document.documentElement) {
              const cs = window.getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden') {
                return NodeFilter.FILTER_REJECT;
              }
              el = el.parentElement;
            }
            return NodeFilter.FILTER_ACCEPT;
          },
        });
        let node;
        while ((node = walker.nextNode())) {
          const parent = node.parentElement;
          if (!parent) continue;
          const fontSizePx = parseFloat(window.getComputedStyle(parent).fontSize);
          if (Number.isFinite(fontSizePx) && fontSizePx < minFontSizePx) {
            found.push({
              text: (node.textContent || '').trim().slice(0, 80),
              fontSizePx,
              tagName: parent.tagName,
              className: typeof parent.className === 'string' ? parent.className : null,
            });
          }
        }
        return found;
      }, PRINT_MIN_FONT_SIZE_PX);

      expect(
        offenders,
        offenders.length
          ? `Found ${offenders.length} text node(s) under 12px in print mode:\n${JSON.stringify(offenders, null, 2)}`
          : '',
      ).toEqual([]);
    });
  }

  test('print: branded primary color (required-badge marker) clears 3:1 against print background — branded-contact', async ({ page }) => {
    // colors.primary is the only brand color that renders in print on the
    // current renderer. colors.surface paints only the topbar background
    // and colors.onSurface only the .app-name color — both topbar children
    // are display:none in the @media print stylesheet, so they are not
    // visible on the printed page and cannot meaningfully be contrast-tested.
    // The required-badge marker is the canonical surface for primary-on-
    // print-background, and is treated as a non-text indicator per WCAG 2.1
    // SC 1.4.11 (3:1 minimum) because its glyph is aria-hidden="true".
    await openFormWithFallback(page, samplePath('branded-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const badge = page.locator('.required-badge').first();
    await expect(badge).toBeVisible();

    const measurement = await badge.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      let bg = 'rgb(255, 255, 255)';
      let cur = el.parentElement;
      while (cur) {
        const c = window.getComputedStyle(cur).backgroundColor;
        const m = c.match(/rgba?\(([^)]+)\)/i);
        if (m) {
          const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
          const alpha = parts.length === 4 ? parts[3] : 1;
          if (alpha >= 0.95) {
            bg = c;
            break;
          }
        }
        cur = cur.parentElement;
      }
      return { color: cs.color, backgroundColor: bg };
    });

    const fgRgba = parseCssColor(measurement.color);
    const bgRgba = parseCssColor(measurement.backgroundColor);
    expect(fgRgba, `parseable foreground color from ${measurement.color}`).toBeTruthy();
    expect(bgRgba, `parseable background color from ${measurement.backgroundColor}`).toBeTruthy();
    const bgRgb = [bgRgba[0], bgRgba[1], bgRgba[2]];
    const fgRgb = fgRgba[3] < 1 ? composite(fgRgba, bgRgb) : [fgRgba[0], fgRgba[1], fgRgba[2]];
    const ratio = contrastRatio(fgRgb, bgRgb);

    expect(
      ratio,
      `Brand primary required-badge in print: ${measurement.color} on ${measurement.backgroundColor} measured ${ratio.toFixed(2)}:1; WCAG 2.1 SC 1.4.11 requires >= 3:1.`,
    ).toBeGreaterThanOrEqual(3);
  });

  test('print: section headers and field labels remain readable against print background — branded-contact', async ({ page }) => {
    // §5g requires that section headers, field labels, and field values
    // remain readable when brand colors are extreme. The print stylesheet
    // hard-codes body color #111111 on white background for non-brand text
    // (section heads, labels, values) — verify that here so a future tweak
    // that lets brand color bleed into structural text fails this check.
    await openFormWithFallback(page, samplePath('branded-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const probes = [
      { selector: '.section-head h2', kind: 'section header', minContrast: 3 },
      // The renderer's text/email/textarea labels are bare <label for> elements
      // without a .field-label class (that class is reserved for group labels
      // and unsupported-field placeholders). Target the canonical <label>
      // markup so this probe applies to the common case in branded-contact.
      { selector: '.field label[for]', kind: 'field label', minContrast: 4.5 },
    ];

    for (const probe of probes) {
      const el = page.locator(probe.selector).first();
      await expect(el, `${probe.kind} present`).toBeVisible();
      const m = await el.evaluate((node) => {
        const cs = window.getComputedStyle(node);
        let bg = 'rgb(255, 255, 255)';
        let cur = node.parentElement;
        while (cur) {
          const c = window.getComputedStyle(cur).backgroundColor;
          const mm = c.match(/rgba?\(([^)]+)\)/i);
          if (mm) {
            const parts = mm[1].split(/[\s,/]+/).filter(Boolean).map(Number);
            const alpha = parts.length === 4 ? parts[3] : 1;
            if (alpha >= 0.95) {
              bg = c;
              break;
            }
          }
          cur = cur.parentElement;
        }
        return { color: cs.color, backgroundColor: bg, fontSize: cs.fontSize };
      });
      const fgRgba = parseCssColor(m.color);
      const bgRgba = parseCssColor(m.backgroundColor);
      const bgRgb = [bgRgba[0], bgRgba[1], bgRgba[2]];
      const fgRgb = fgRgba[3] < 1 ? composite(fgRgba, bgRgb) : [fgRgba[0], fgRgba[1], fgRgba[2]];
      const ratio = contrastRatio(fgRgb, bgRgb);
      expect(
        ratio,
        `${probe.kind} (${probe.selector}) in print: ${m.color} on ${m.backgroundColor} at ${m.fontSize} measured ${ratio.toFixed(2)}:1; required >= ${probe.minContrast}:1.`,
      ).toBeGreaterThanOrEqual(probe.minContrast);
    }
  });

  test('print: <mark>, <del> and <ins> keep their treatments — ai-question-html', async ({ page }) => {
    await openFormWithFallback(page, samplePath('ai-question-html.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const block = page.locator('[data-field-id="reporting-changes"] .html-block');
    const styles = {};
    for (const tag of ['mark', 'del', 'ins']) {
      const el = block.locator(tag).first();
      await expect(el, `<${tag}> visible in print`).toBeVisible();
      styles[tag] = await el.evaluate((node) => {
        const cs = window.getComputedStyle(node);
        return {
          background: cs.backgroundColor,
          decoration: cs.textDecorationLine,
          printColorAdjust: cs.printColorAdjust || cs.webkitPrintColorAdjust,
        };
      });
    }

    for (const tag of ['mark', 'del', 'ins']) {
      const bg = parseCssColor(styles[tag].background);
      expect(bg && bg[3] > 0, `<${tag}> keeps a background tint in print (${styles[tag].background})`).toBe(true);
      expect(styles[tag].printColorAdjust, `<${tag}> tint is printed`).toBe('exact');
    }
    expect(styles.del.decoration).toContain('line-through');
    expect(styles.ins.decoration).toContain('underline');
  });

  test('print: follow-up callouts keep their note and drop their buttons — follow-up-review', async ({ page }) => {
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const callouts = page.locator('.field-follow-up');
    await expect(callouts).toHaveCount(4);
    for (let index = 0; index < 4; index += 1) {
      const callout = callouts.nth(index);
      // Every tab panel prints, so the callout in the second tab shows too.
      await expect(callout.locator('.field-follow-up-note')).toBeVisible();
      await expect(callout.locator('.field-follow-up-lead')).toBeVisible();
      await expect(callout.locator('.field-follow-up-action')).toBeHidden();
    }
  });
});
