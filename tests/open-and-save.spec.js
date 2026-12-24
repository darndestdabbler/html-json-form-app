// @ts-check
const fs = require('fs/promises');
const path = require('path');
const { test, expect } = require('@playwright/test');

const SAMPLE_FILE = 'renderer/samples/simple-contact.form.json';
const SAMPLE_SOURCE_PATH = path.resolve(__dirname, '..', 'renderer', 'samples', 'simple-contact.form.json');

const TEST_IDS = {
  startupExperience: 'open-and-save:startup-experience',
  openFlow: 'open-and-save:open-flow',
  saveFlow: 'open-and-save:save-flow',
};

const TEST_DATA = {
  sampleFile: SAMPLE_FILE,
  editedValues: {
    fullName: 'Avery Stone',
    emailAddress: 'avery.stone@example.com',
    phoneDigits: '2125550148',
    phoneFormatted: '(212) 555-0148',
    message: 'Please send the updated pricing guide.',
    submittedBy: 'Avery Stone',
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

test.describe('Open and Save Workflow', () => {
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

  test('Renderer landing state feels clean and focused', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.startupExperience });

    await expect(page).toHaveTitle(/Form/);
    await expect(page.locator('#app-name-heading')).toBeVisible();
    await expect(page.locator('#open-button')).toBeVisible();
    await expect(page.locator('#save-button')).toBeDisabled();
    await expect(page.locator('#empty-state')).toBeVisible();
    await expect(page.locator('#form-sections')).toBeHidden();
    await expect(page.locator('#navigation-pane')).not.toBeVisible();
  });

  test('Opening a sample form renders correctly in the main canvas', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.openFlow });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#file-name')).toHaveText('simple-contact.form.json');
    await expect(page.locator('#empty-state')).toBeHidden();
    await expect(page.locator('#form-sections')).toBeVisible();
    await expect(page.locator('#section-contact-details')).toBeVisible();
    await expect(page.locator('#navigation-pane')).toBeVisible();
    await expect(page.locator('#navigation-list .nav-button')).toHaveCount(1);
    await expect(page.locator('#navigation-list .nav-button')).toHaveText('Contact Details›');
    await expect(page.locator('#save-button')).toBeEnabled();
  });

  test('Saving and reopening a form inspires confidence', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.saveFlow });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await page.locator('input[name="full-name"]').fill(TEST_DATA.editedValues.fullName);
    await page.locator('input[name="email-address"]').fill(TEST_DATA.editedValues.emailAddress);
    await page.locator('input[name="phone-number"]').fill(TEST_DATA.editedValues.phoneDigits);
    await expect(page.locator('input[name="phone-number"]')).toHaveValue(TEST_DATA.editedValues.phoneFormatted);
    await page.locator('textarea[name="message"]').fill(TEST_DATA.editedValues.message);
    await page.locator('#submitted-by-input').fill(TEST_DATA.editedValues.submittedBy);

    const savedPath = await saveDownloadedForm(page, testInfo);

    await expect(page.locator('#save-toast')).toHaveText('Draft saved.');
    await expect(page.locator('#save-toast')).toBeVisible();
    await expect(page.locator('#save-toast')).toBeHidden({ timeout: 5000 });

    const savedForm = await readSavedForm(savedPath);
    expect(savedForm.sections[0].fields.find((field) => field.fieldId === 'full-name')?.value).toBe(TEST_DATA.editedValues.fullName);
    expect(savedForm.sections[0].fields.find((field) => field.fieldId === 'email-address')?.value).toBe(TEST_DATA.editedValues.emailAddress);
    expect(savedForm.sections[0].fields.find((field) => field.fieldId === 'phone-number')?.value).toBe(TEST_DATA.editedValues.phoneFormatted);
    expect(savedForm.sections[0].fields.find((field) => field.fieldId === 'message')?.value).toBe(TEST_DATA.editedValues.message);
    expect(savedForm.submittedBy).toBe(TEST_DATA.editedValues.submittedBy);

    await page.goto('/index.html');
    await openFormWithFallback(page, savedPath);

    await expect(page.locator('input[name="full-name"]')).toHaveValue(TEST_DATA.editedValues.fullName);
    await expect(page.locator('input[name="email-address"]')).toHaveValue(TEST_DATA.editedValues.emailAddress);
    await expect(page.locator('input[name="phone-number"]')).toHaveValue(TEST_DATA.editedValues.phoneFormatted);
    await expect(page.locator('textarea[name="message"]')).toHaveValue(TEST_DATA.editedValues.message);
    await expect(page.locator('#submitted-by-input')).toHaveValue(TEST_DATA.editedValues.submittedBy);
  });

  test('Saving and marking complete both keep the assignment block unchanged', async ({ page }, testInfo) => {
    const assignment = { projectId: 3, assignmentId: 41, formId: 7, formVersion: 2, issuedTo: 'Avery Stone' };
    const form = {
      formTitle: 'Issued form',
      formVersion: '1.0',
      status: 'blank',
      assignment,
      sections: [{
        sectionId: 'main',
        sectionTitle: 'Main',
        sectionType: 'standard',
        fields: [{ fieldId: 'answer', fieldLabel: 'Answer', fieldType: 'text' }],
      }],
    };

    await openFormWithFallback(page, {
      name: 'issued.form.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(form)),
    });
    await page.locator('input[name="answer"]').fill('Yes');

    const draft = await readSavedForm(await saveDownloadedForm(page, testInfo));
    expect(draft.status).toBe('in-progress');
    expect(draft.assignment).toEqual(assignment);

    const completed = await readSavedForm(await saveDownloadedForm(page, testInfo, '#mark-complete-button'));
    expect(completed.status).toBe('submitted');
    expect(completed.assignment).toEqual(assignment);
  });
});

test.describe('Sample loader restriction', () => {
  const REJECTED_SAMPLES = [
    { label: 'an absolute cross-origin URL', value: 'https://example.invalid/evil.form.json', marker: 'example.invalid' },
    { label: 'a protocol-relative URL', value: '//example.invalid/evil.form.json', marker: 'example.invalid' },
    { label: 'a ../ path', value: '../samples/simple-contact.form.json', marker: 'simple-contact.form.json' },
  ];

  for (const sample of REJECTED_SAMPLES) {
    test(`rejects ${sample.label} without fetching it`, async ({ page }) => {
      const requested = [];
      page.on('request', (request) => {
        if (!request.isNavigationRequest()) {
          requested.push(request.url());
        }
      });

      await page.goto(`/index.html?sample=${encodeURIComponent(sample.value)}`);

      await expect(page.locator('#file-name')).toHaveText('Sample load failed');
      await expect(page.locator('#empty-state')).toBeVisible();
      expect(requested.filter((url) => url.includes(sample.marker))).toEqual([]);
    });
  }
});
