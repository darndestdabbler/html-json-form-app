// @ts-check
const path = require('path');
const { test, expect } = require('@playwright/test');

const BROKEN_SAMPLE_FILE = 'renderer/samples/broken-prefill.form.json';
const BROKEN_SAMPLE_SOURCE_PATH = path.resolve(
  __dirname, '..', 'renderer', 'samples', 'broken-prefill.form.json'
);

const CLEAN_SAMPLE_FILE = 'renderer/samples/simple-contact.form.json';
const CLEAN_SAMPLE_SOURCE_PATH = path.resolve(
  __dirname, '..', 'renderer', 'samples', 'simple-contact.form.json'
);

const TEST_IDS = {
  notInUnit: 'batch-validation:operator-not-in-unit',
  oneOfFieldsUnit: 'batch-validation:operator-one-of-fields-unit',
  crossFieldEqualsUnit: 'batch-validation:operator-cross-field-equals-unit',
  panelLoadSurface: 'batch-validation:prefill-panel-load-surface',
  panelClickFocus: 'batch-validation:prefill-panel-click-focus',
  panelHiddenOnClean: 'batch-validation:prefill-panel-hidden-on-clean',
};

const TEST_DATA = {
  brokenSample: BROKEN_SAMPLE_FILE,
  cleanSample: CLEAN_SAMPLE_FILE,
  expectedCountText: /4\s+fields?\s+need\s+review,\s+2\s+of\s+which\s+(?:is|are)\s+required\./,
  applicantSectionTitle: 'Applicant Details',
  contactSectionTitle: 'Contact Verification',
  fullNameRequiredMessage: 'This field is required.',
  crossFieldMessageFragment: 'Confirmation email must match',
  oneOfFieldsMessageFragment: 'Preferred contact must match',
  notInMessageFragment: 'Replace placeholder company name',
};

const consoleErrorsByPage = new WeakMap();

async function openFormWithFallback(page, filePath, triggerSelector = '#open-button') {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator(triggerSelector).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

test.describe('Batch validation — operator helpers', () => {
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

    await page.goto('/index.html');
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('evaluateNotIn covers forbidden hit, miss, empties, and coercion', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.notInUnit });

    const results = await page.evaluate(() => {
      const { evaluateNotIn } = window.__validationOperators;
      return {
        forbiddenHitDefault: evaluateNotIn('admin', ['admin', 'root']),
        forbiddenHitCustom: evaluateNotIn('root', ['admin', 'root'], 'Username is reserved.'),
        nonHit: evaluateNotIn('user', ['admin', 'root']),
        emptyList: evaluateNotIn('user', []),
        nullList: evaluateNotIn('user', null),
        emptyValue: evaluateNotIn('', ['admin', 'root']),
        numericCoercion: evaluateNotIn(5, ['5', '10']),
        stringCoercion: evaluateNotIn('5', [5, 10]),
        arrayValueIsNotEqual: evaluateNotIn(['a'], ['a']),
      };
    });

    expect(results.forbiddenHitDefault).toBe('This value is not allowed.');
    expect(results.forbiddenHitCustom).toBe('Username is reserved.');
    expect(results.nonHit).toBeNull();
    expect(results.emptyList).toBeNull();
    expect(results.nullList).toBeNull();
    expect(results.emptyValue).toBeNull();
    expect(results.numericCoercion).toBe('This value is not allowed.');
    expect(results.stringCoercion).toBe('This value is not allowed.');
    expect(results.arrayValueIsNotEqual).toBeNull();
  });

  test('evaluateOneOfFields covers match, miss, empties, and coercion', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.oneOfFieldsUnit });

    const results = await page.evaluate(() => {
      const { evaluateOneOfFields } = window.__validationOperators;
      return {
        noMatchDefault: evaluateOneOfFields('value1', ['value2', 'value3']),
        noMatchCustom: evaluateOneOfFields('value1', ['value2', 'value3'], 'Custom message.'),
        match: evaluateOneOfFields('value2', ['value2', 'value3']),
        emptyOtherValues: evaluateOneOfFields('value1', []),
        nullOtherValues: evaluateOneOfFields('value1', null),
        allEmptyOtherValues: evaluateOneOfFields('value1', ['', null, undefined]),
        emptyValue: evaluateOneOfFields('', ['value2', 'value3']),
        numericCoercionMatch: evaluateOneOfFields('10', [5, 10, 15]),
        skipsEmptiesAndMatchesLater: evaluateOneOfFields('Jordan Lee', ['', 'Jordan Lee']),
      };
    });

    expect(results.noMatchDefault).toBe('Value must match one of the related fields.');
    expect(results.noMatchCustom).toBe('Custom message.');
    expect(results.match).toBeNull();
    expect(results.emptyOtherValues).toBeNull();
    expect(results.nullOtherValues).toBeNull();
    expect(results.allEmptyOtherValues).toBe('Value must match one of the related fields.');
    expect(results.emptyValue).toBeNull();
    expect(results.numericCoercionMatch).toBeNull();
    expect(results.skipsEmptiesAndMatchesLater).toBeNull();
  });

  test('evaluateCrossFieldEquals covers equal, unequal, empties, and coercion', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.crossFieldEqualsUnit });

    const results = await page.evaluate(() => {
      const { evaluateCrossFieldEquals } = window.__validationOperators;
      return {
        equal: evaluateCrossFieldEquals('test@example.com', 'test@example.com'),
        unequalDefault: evaluateCrossFieldEquals('test@example.com', 'test@example.co'),
        unequalCustom: evaluateCrossFieldEquals('a', 'b', 'Fields must be identical.'),
        emptyValue: evaluateCrossFieldEquals('', 'test@example.com'),
        emptyOtherValue: evaluateCrossFieldEquals('test@example.com', ''),
        numericCoercion: evaluateCrossFieldEquals('123', 123),
        arrayUnequal: evaluateCrossFieldEquals(['a'], ['a']),
      };
    });

    expect(results.equal).toBeNull();
    expect(results.unequalDefault).toBe('Value must match the related field.');
    expect(results.unequalCustom).toBe('Fields must be identical.');
    expect(results.emptyValue).toBeNull();
    expect(results.emptyOtherValue).toBeNull();
    expect(results.numericCoercion).toBeNull();
    expect(results.arrayUnequal).toBe('Value must match the related field.');
  });
});

test.describe('Pre-fill issues panel — load-time surface', () => {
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

    await page.goto('/index.html');
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('Broken prefill surfaces every issue grouped by section on load', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.panelLoadSurface });

    await openFormWithFallback(page, BROKEN_SAMPLE_SOURCE_PATH);

    const panel = page.locator('#prefill-issues');
    await expect(panel).toBeVisible();
    await expect(page.locator('#prefill-issues-count')).toHaveText(TEST_DATA.expectedCountText);

    const applicantGroup = panel.locator('.prefill-issues-group', {
      has: page.locator('.prefill-issues-group-title', { hasText: TEST_DATA.applicantSectionTitle }),
    });
    await expect(applicantGroup).toBeVisible();

    const fullNameButton = applicantGroup.locator('.prefill-issues-button', { hasText: 'Full Name' });
    await expect(fullNameButton).toBeVisible();
    await expect(fullNameButton.locator('.prefill-issues-required')).toBeVisible();
    await expect(fullNameButton.locator('.prefill-issues-message')).toHaveText(TEST_DATA.fullNameRequiredMessage);

    const companyButton = applicantGroup.locator('.prefill-issues-button', { hasText: 'Company' });
    await expect(companyButton).toBeVisible();
    await expect(companyButton.locator('.prefill-issues-required')).toHaveCount(0);
    await expect(companyButton.locator('.prefill-issues-message'))
      .toContainText(TEST_DATA.notInMessageFragment);

    const contactGroup = panel.locator('.prefill-issues-group', {
      has: page.locator('.prefill-issues-group-title', { hasText: TEST_DATA.contactSectionTitle }),
    });
    await expect(contactGroup).toBeVisible();

    const confirmEmailButton = contactGroup.locator('.prefill-issues-button', { hasText: 'Confirm Email' });
    await expect(confirmEmailButton).toBeVisible();
    await expect(confirmEmailButton.locator('.prefill-issues-required')).toBeVisible();
    await expect(confirmEmailButton.locator('.prefill-issues-message'))
      .toContainText(TEST_DATA.crossFieldMessageFragment);

    const preferredContactButton = contactGroup
      .locator('.prefill-issues-button', { hasText: 'Preferred Contact Name' });
    await expect(preferredContactButton).toBeVisible();
    await expect(preferredContactButton.locator('.prefill-issues-required')).toHaveCount(0);
    await expect(preferredContactButton.locator('.prefill-issues-message'))
      .toContainText(TEST_DATA.oneOfFieldsMessageFragment);
  });

  test('Clicking an issue moves keyboard focus to the offending field', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.panelClickFocus });

    await openFormWithFallback(page, BROKEN_SAMPLE_SOURCE_PATH);

    const fullNameButton = page.locator('.prefill-issues-button[data-entry-key="applicant-details|||full-name"]');
    await expect(fullNameButton).toBeVisible();
    await fullNameButton.click();

    await expect(page.locator('input[name="full-name"]')).toBeFocused();
  });

  test('Clean prefill keeps the pre-fill issues panel hidden', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.panelHiddenOnClean });

    await openFormWithFallback(page, CLEAN_SAMPLE_SOURCE_PATH);

    await expect(page.locator('#file-name')).toHaveText('simple-contact.form.json');
    await expect(page.locator('#prefill-issues')).toBeHidden();
  });
});
