// @ts-check
const path = require('path');
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const SAMPLES = [
  'branded-contact.form.json',
  'broken-prefill.form.json',
  'employee-onboarding.form.json',
  'expense-report.form.json',
  'simple-contact.form.json',
];

const TOPBAR_ACTION_BUTTON_IDS = {
  footerSave: 'footer-save-button',
  footerSubmit: 'footer-submit-button',
};

const consoleErrorsByPage = new WeakMap();

function samplePath(sampleName) {
  return path.resolve(__dirname, '..', 'renderer', 'samples', sampleName);
}

async function openFormWithFallback(page, filePath, triggerSelector = '#open-button') {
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
  const consoleErrors = consoleErrorsByPage.get(page) || [];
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

test.describe('axe-core a11y scan', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  for (const sampleName of SAMPLES) {
    test(`axe-core scan: ${sampleName}`, async ({ page }) => {
      await openFormWithFallback(page, samplePath(sampleName));
      await expect(page.locator('#form-sections')).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      const violations = results.violations;
      const seriousOrCritical = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      const minorOrModerate = violations.filter((v) => v.impact === 'minor' || v.impact === 'moderate');

      if (minorOrModerate.length > 0) {
        const summary = minorOrModerate
          .map((v) => `${v.id} (${v.impact}, ${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'})`)
          .join(', ');
        console.warn(`axe-core ${sampleName}: ${minorOrModerate.length} minor/moderate violation(s): ${summary}`);
      }

      const failureSummary = seriousOrCritical
        .map((v) => {
          const targets = v.nodes.map((n) => n.target.join(' ')).join('; ');
          return `  - ${v.id} [${v.impact}] (${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'}): ${v.help} — targets: ${targets}`;
        })
        .join('\n');
      const failureMessage = seriousOrCritical.length > 0
        ? `axe-core found serious/critical violations on ${sampleName}:\n${failureSummary}`
        : '';

      expect(seriousOrCritical, failureMessage).toEqual([]);
    });
  }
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

  test('completed form: tabbing past the last field lands on the Save then Save & Mark Submitted controls', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const lastFieldFocusable = page
      .locator('#section-contact-details .field[data-field-id="message"]')
      .locator('input, select, textarea')
      .first();
    await lastFieldFocusable.focus();

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe(TOPBAR_ACTION_BUTTON_IDS.footerSave);

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe(TOPBAR_ACTION_BUTTON_IDS.footerSubmit);
    // NOTE: rework-proposal.md §5g says "tabbing past the last field lands
    // on the Save / Save & Mark Submitted controls" without naming the DOM
    // location of those controls. The action row's #footer-save-button and
    // #footer-submit-button are the natural post-form sequence in this
    // renderer; the topbar Save sits before the form in document order.
  });
});
