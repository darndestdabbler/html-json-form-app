// @ts-check
const fs = require('fs/promises');
const path = require('path');
const { test, expect } = require('@playwright/test');

const SAMPLE_FILE = 'renderer/samples/simple-contact.form.json';
const SAMPLE_SOURCE_PATH = path.resolve(__dirname, '..', 'renderer', 'samples', 'simple-contact.form.json');

const TEST_IDS = {
  coreFields: 'simple-contact:core-fields',
  headerMetadata: 'simple-contact:header-metadata',
};

const TEST_DATA = {
  sampleFile: SAMPLE_FILE,
  coreFields: {
    fullName: 'Jordan Rivera',
    emailAddress: 'jordan.rivera@example.com',
    phoneDigits: '6465550199',
    phoneFormatted: '(646) 555-0199',
    message: 'Following up on the accessibility review notes.',
  },
  headerMetadata: {
    submittedStatus: 'Submitted',
    submittedBy: 'Taylor Reviewer',
  },
};

const consoleErrorsByPage = new WeakMap();

async function openFormWithFallback(page, filePath, triggerSelector = '#open-button') {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator(triggerSelector).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

async function saveDownloadedForm(page, testInfo, triggerSelector = '#save-button') {
  const downloadPromise = page.waitForEvent('download');
  await page.locator(triggerSelector).click();
  const download = await downloadPromise;
  const savedPath = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(savedPath);
  return savedPath;
}

async function readSavedForm(savedPath) {
  return JSON.parse(await fs.readFile(savedPath, 'utf8'));
}

test.describe('Simple Contact Form', () => {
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

  // UAT item: Simple Contact Form > Core Fields
  test('Simple contact fields accept edited values and preserve the phone mask', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.coreFields });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#section-contact-details')).toBeVisible();
    await page.getByLabel('Full Name').fill(TEST_DATA.coreFields.fullName);
    await page.getByLabel('Email Address').fill(TEST_DATA.coreFields.emailAddress);
    await page.getByLabel('Phone Number').fill(TEST_DATA.coreFields.phoneDigits);
    await page.getByLabel('Message').fill(TEST_DATA.coreFields.message);

    await expect(page.getByLabel('Full Name')).toHaveValue(TEST_DATA.coreFields.fullName);
    await expect(page.getByLabel('Email Address')).toHaveValue(TEST_DATA.coreFields.emailAddress);
    await expect(page.getByLabel('Phone Number')).toHaveValue(TEST_DATA.coreFields.phoneFormatted);
    await expect(page.getByLabel('Message')).toHaveValue(TEST_DATA.coreFields.message);
  });

  // UAT item: Simple Contact Form > Header Metadata
  test('Header metadata keeps submitted status and Submitted By across a save', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.headerMetadata });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#status-pill')).toHaveAttribute('data-status', 'submitted');
    await expect(page.locator('#status-text')).toHaveText(TEST_DATA.headerMetadata.submittedStatus);
    await expect(page.locator('#submitted-by-input')).toBeEnabled();
    await expect(page.locator('#submitted-by-input')).toHaveValue('');

    await page.locator('#submitted-by-input').fill(TEST_DATA.headerMetadata.submittedBy);

    const savedPath = await saveDownloadedForm(page, testInfo);

    const saveToast = page.locator('#save-toast');
    await expect(saveToast).toHaveText('Draft saved.');
    await expect(saveToast).toBeVisible();
    await expect(page.locator('#canvas-meta')).toContainText('Last saved');
    await expect(saveToast).toBeHidden({ timeout: 5000 });

    const savedForm = await readSavedForm(savedPath);
    expect(savedForm.status).toBe('submitted');
    expect(savedForm.submittedBy).toBe(TEST_DATA.headerMetadata.submittedBy);
    expect(typeof savedForm.submittedDate).toBe('string');
    expect(savedForm.submittedDate.length).toBeGreaterThan(0);

    await page.goto('/index.html');
    await openFormWithFallback(page, savedPath);

    await expect(page.locator('#status-pill')).toHaveAttribute('data-status', 'submitted');
    await expect(page.locator('#status-text')).toHaveText(TEST_DATA.headerMetadata.submittedStatus);
    await expect(page.locator('#submitted-by-input')).toHaveValue(TEST_DATA.headerMetadata.submittedBy);
  });
});
