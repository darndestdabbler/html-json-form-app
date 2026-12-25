// @ts-check
const path = require('path');
const { test, expect } = require('@playwright/test');

const SAMPLE_FILE = 'renderer/samples/expense-report.form.json';
const SAMPLE_SOURCE_PATH = path.resolve(__dirname, '..', 'renderer', 'samples', 'expense-report.form.json');

const TEST_IDS = {
  desktopNavigationPane: 'navigation:desktop-navigation-pane',
  responsiveNavigation: 'navigation:responsive-navigation',
};

const TEST_DATA = {
  sampleFile: SAMPLE_FILE,
  desktopViewport: {
    width: 1440,
    height: 900,
  },
  mobileViewport: {
    width: 430,
    height: 932,
  },
};

const consoleErrorsByPage = new WeakMap();

async function openFormWithFallback(page, filePath, triggerSelector = '#open-button') {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator(triggerSelector).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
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
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('Desktop navigation pane stays anchored while the form canvas scrolls', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.desktopNavigationPane });

    await page.setViewportSize(TEST_DATA.desktopViewport);
    await page.goto('/index.html');
    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    const navigationPane = page.locator('#navigation-pane');
    const navigationButtons = page.locator('#navigation-list .nav-button');
    const mobileJump = page.locator('#mobile-jump');
    const contentArea = page.locator('.content-area');

    await expect(navigationPane).toBeVisible();
    await expect(mobileJump).toBeHidden();
    await expect(navigationButtons).toHaveCount(3);
    // Each entry carries the count of fields still needing attention in
    // the blank expense report (required and empty).
    await expect(navigationButtons).toHaveText([
      'Employee Information4›',
      'Expense Line Items3›',
      'Approval1›',
    ]);

    const beforeScrollBox = await navigationPane.boundingBox();
    expect(beforeScrollBox).not.toBeNull();

    await contentArea.hover();
    await page.mouse.wheel(0, 1800);

    await expect.poll(async () => {
      return contentArea.evaluate((element) => Math.round(element.scrollTop));
    }).toBeGreaterThan(150);
    await expect(page.locator('#section-approval')).toBeInViewport();

    const afterScrollBox = await navigationPane.boundingBox();
    expect(afterScrollBox).not.toBeNull();
    expect(Math.abs(afterScrollBox.x - beforeScrollBox.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(afterScrollBox.y - beforeScrollBox.y)).toBeLessThanOrEqual(1);
  });

  test('Responsive jump control reaches the requested section on narrow screens', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.responsiveNavigation });

    await page.setViewportSize(TEST_DATA.mobileViewport);
    await page.goto('/index.html');
    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    const navigationPane = page.locator('#navigation-pane');
    const mobileJump = page.locator('#mobile-jump');
    const jumpSelect = page.locator('#jump-select');
    const approvalSection = page.locator('#section-approval');
    const approvalFirstRadio = page.locator('#approval-base-approval-status-0');

    await expect(navigationPane).toBeHidden();
    await expect(mobileJump).toBeVisible();
    await expect(jumpSelect.locator('option')).toHaveCount(4);

    await jumpSelect.selectOption('approval');

    await expect(jumpSelect).toHaveValue('approval');
    await expect(approvalSection).toBeInViewport();
    await expect(approvalFirstRadio).toBeFocused();
  });
});

const FOLLOW_UP_SOURCE_PATH = path.resolve(__dirname, '..', 'renderer', 'samples', 'follow-up-review.form.json');

const FOLLOW_UP_ENTRIES = [
  'Vendor Profile›',
  'Services3›',
  'Compliance1›',
  'Certifications›',
  'Data Handling1›',
  'Sign-off1›',
];

const ATTENTION_ENTRIES = ['Services3›', 'Compliance1›', 'Data Handling1›', 'Sign-off1›'];

test.describe('Navigation — what is left', () => {
  test.beforeEach(async ({ page }) => {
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
      // The scroll observer also moves the active entry as sections pass
      // through the viewport. Without it, the active entry changes only
      // when the person clicks an entry or focuses a field, which is what
      // these tests drive.
      delete window.IntersectionObserver;
    });
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  async function openFollowUpSample(page, viewport = TEST_DATA.desktopViewport) {
    await page.setViewportSize(viewport);
    await page.goto('/index.html');
    await openFormWithFallback(page, FOLLOW_UP_SOURCE_PATH);
    await expect(page.locator('.field-follow-up').first()).toBeAttached();
  }

  const paneFilter = (page, filter) => page.locator(`#navigation-pane .nav-filter-button[data-filter="${filter}"]`);
  const mobileFilter = (page, filter) => page.locator(`#mobile-jump .nav-filter-button[data-filter="${filter}"]`);
  const entry = (page, label) => page.locator('#navigation-list .nav-button', { hasText: label });

  test('Each entry shows its count, and an entry with nothing left shows none', async ({ page }) => {
    await openFollowUpSample(page);

    await expect(page.locator('#navigation-list .nav-button')).toHaveText(FOLLOW_UP_ENTRIES);
    await expect(entry(page, 'Vendor Profile').locator('.nav-count')).toBeHidden();
    await expect(entry(page, 'Certifications').locator('.nav-count')).toBeHidden();
    await expect(entry(page, 'Services').locator('.nav-count')).toHaveText('3');

    await expect(entry(page, 'Services')).toHaveAttribute('aria-label', 'Services, 3 need attention');
    await expect(entry(page, 'Sign-off')).toHaveAttribute('aria-label', 'Sign-off, 1 needs attention');
    await expect(entry(page, 'Vendor Profile')).not.toHaveAttribute('aria-label', /.+/);
    // Compliance has only children: it shows their sum.
    await expect(entry(page, 'Compliance').locator('.nav-count')).toHaveText('1');

    await expect(paneFilter(page, 'attention')).toHaveText('Needs attention (5)');
    await expect(paneFilter(page, 'all')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Needs attention hides finished entries and All brings them back, by click and by keyboard', async ({ page }) => {
    await openFollowUpSample(page);
    const buttons = page.locator('#navigation-list .nav-button:visible');

    await paneFilter(page, 'attention').click();
    await expect(paneFilter(page, 'attention')).toHaveAttribute('aria-pressed', 'true');
    await expect(paneFilter(page, 'all')).toHaveAttribute('aria-pressed', 'false');
    await expect(buttons).toHaveText(ATTENTION_ENTRIES);

    await paneFilter(page, 'all').click();
    await expect(paneFilter(page, 'all')).toHaveAttribute('aria-pressed', 'true');
    await expect(paneFilter(page, 'attention')).toHaveAttribute('aria-pressed', 'false');
    await expect(buttons).toHaveText(FOLLOW_UP_ENTRIES);

    await paneFilter(page, 'attention').focus();
    await page.keyboard.press('Enter');
    await expect(paneFilter(page, 'attention')).toHaveAttribute('aria-pressed', 'true');
    await expect(buttons).toHaveText(ATTENTION_ENTRIES);

    await page.keyboard.press('Shift+Tab');
    await expect(paneFilter(page, 'all')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(paneFilter(page, 'all')).toHaveAttribute('aria-pressed', 'true');
    await expect(buttons).toHaveText(FOLLOW_UP_ENTRIES);
  });

  test('A follow-up in a tab that is not showing is counted, and its entry shows the tab and focuses the field', async ({ page }) => {
    await openFollowUpSample(page);

    const dataHandlingPanel = page.locator('#section-compliance .tab-panel[data-tab-id="data-handling"]');
    await expect(dataHandlingPanel).toBeHidden();
    await expect(entry(page, 'Data Handling').locator('.nav-count')).toHaveText('1');

    await paneFilter(page, 'attention').click();
    await entry(page, 'Data Handling').click();

    await expect(dataHandlingPanel).toBeVisible();
    await expect(page.locator('#compliance-data-handling-data-location')).toBeFocused();
    await expect(dataHandlingPanel.locator('.field-follow-up-text')).toContainText('Follow-up:');
  });

  test('Finishing the last item under the active entry keeps the entry until another is chosen', async ({ page }) => {
    await openFollowUpSample(page);
    await paneFilter(page, 'attention').click();

    await entry(page, 'Sign-off').click();
    const reviewerName = page.locator('input[name="reviewer-name"]');
    await expect(reviewerName).toBeFocused();
    await reviewerName.fill('Pat Reviewer');

    await expect(entry(page, 'Sign-off')).toBeVisible();
    await expect(entry(page, 'Sign-off')).toHaveClass(/is-active/);
    await expect(entry(page, 'Sign-off').locator('.nav-count')).toBeHidden();
    await expect(paneFilter(page, 'attention')).toHaveText('Needs attention (4)');

    await entry(page, 'Services').click();
    await expect(entry(page, 'Sign-off')).toBeHidden();
    await expect(entry(page, 'Services')).toHaveClass(/is-active/);
  });

  test('With everything addressed the pane says "Nothing needs attention."', async ({ page }) => {
    await openFollowUpSample(page);
    await paneFilter(page, 'attention').click();
    await expect(page.locator('#navigation-empty')).toBeHidden();

    await page.locator('input[name="reviewer-name"]').fill('Pat Reviewer');
    await page.locator('.field[data-field-id="service-summary"] .field-follow-up-action').click();
    await page.locator('.field[data-field-id="insurance-notes"] .field-follow-up-action').click();
    await page.locator('.field[data-field-id="payment-terms"] .field-review-accept').click();
    await entry(page, 'Data Handling').click();
    await page.locator('.field[data-field-id="data-location"] .field-follow-up-action').click();

    await expect(paneFilter(page, 'attention')).toHaveText('Needs attention (0)');
    await expect(page.locator('#navigation-empty')).toBeVisible();
    await expect(page.locator('#navigation-empty')).toHaveText('Nothing needs attention.');
    await expect(paneFilter(page, 'all')).toBeVisible();

    await paneFilter(page, 'all').click();
    await expect(page.locator('#navigation-empty')).toBeHidden();
    await expect(page.locator('#navigation-list .nav-button:visible')).toHaveCount(6);
  });

  test('At the narrow viewport, Jump to Section lists only entries that need attention once the filter is on', async ({ page }) => {
    await openFollowUpSample(page, TEST_DATA.mobileViewport);

    const jumpSelect = page.locator('#jump-select');
    const optionValues = () => jumpSelect.locator('option').evaluateAll((options) => options.map((option) => option.value));

    await expect(page.locator('#mobile-jump')).toBeVisible();
    await expect(jumpSelect.locator('option')).toHaveCount(7);

    await mobileFilter(page, 'attention').click();
    await expect(mobileFilter(page, 'attention')).toHaveAttribute('aria-pressed', 'true');
    // The pane's pair stays in step with the mobile pair.
    await expect(paneFilter(page, 'attention')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(optionValues).toEqual(['', 'services', 'compliance', 'compliance-data-handling', 'sign-off']);

    await jumpSelect.selectOption('compliance-data-handling');
    await expect(page.locator('#compliance-data-handling-data-location')).toBeFocused();

    await mobileFilter(page, 'all').click();
    await expect(jumpSelect.locator('option')).toHaveCount(7);
  });
});
