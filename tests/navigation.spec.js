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

  // UAT item: Navigation > Desktop Navigation Pane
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
    await expect(navigationButtons).toHaveText([
      'Employee Information›',
      'Expense Line Items›',
      'Approval›',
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

  // UAT item: Navigation > Responsive Navigation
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
