// @ts-check
const fs = require('fs/promises');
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
  topbarBadgeSurface: 'batch-validation:prefill-topbar-badge-surface',
  topbarBadgeClickFocus: 'batch-validation:prefill-topbar-badge-click-focus',
  submittedRegression: 'batch-validation:submitted-form-empty-prefill-panel',
  summarySubmittedState: 'batch-validation:summary-submitted-state',
  reviewInitial: 'batch-validation:review-initial-load-surface',
  reviewPerFieldAccept: 'batch-validation:review-per-field-accept',
  reviewEditClears: 'batch-validation:review-edit-clears-flag',
  reviewConfirmAll: 'batch-validation:review-confirm-all-reviewed',
  reviewDraftPreserves: 'batch-validation:review-draft-save-preserves-flags',
  reviewSubmitPurges: 'batch-validation:review-submit-save-purges-flags',
  reviewSubmitBlocked: 'batch-validation:review-submit-blocked-while-flagged',
  purgePure: 'batch-validation:purge-pure-function',
  purgeIdempotent: 'batch-validation:purge-idempotent-on-clean-form',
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
    await expect(page.locator('#prefill-issues-badge')).toBeHidden();
  });

  test('Broken prefill surfaces the persistent topbar badge with the issue count', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.topbarBadgeSurface });

    await openFormWithFallback(page, BROKEN_SAMPLE_SOURCE_PATH);

    const badge = page.locator('#prefill-issues-badge');
    await expect(badge).toBeVisible();
    await expect(page.locator('#prefill-issues-badge-count'))
      .toHaveText('4 pre-fill issues (2 required)');
    await expect(badge).toHaveAttribute('aria-controls', 'prefill-issues');
    // WCAG 2.5.3: the accessible name begins with the text the badge shows.
    await expect(badge).toHaveAttribute(
      'aria-label',
      '4 pre-fill issues (2 required). Jump to the list.'
    );
  });

  test('Clicking the topbar pre-fill badge focuses the first issue button in the panel', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.topbarBadgeClickFocus });

    await openFormWithFallback(page, BROKEN_SAMPLE_SOURCE_PATH);

    const badge = page.locator('#prefill-issues-badge');
    await expect(badge).toBeVisible();
    await badge.click();

    const firstIssueButton = page.locator('#prefill-issues .prefill-issues-button').first();
    await expect(firstIssueButton).toBeFocused();
  });
});

function buildAiPrefilledFixture() {
  return {
    formTitle: 'AI Prefilled Sample',
    formDescription: 'Fixture exercising requiresHumanReview lifecycle.',
    status: 'in-progress',
    sections: [
      {
        sectionId: 'applicant',
        sectionTitle: 'Applicant',
        sectionType: 'standard',
        fields: [
          {
            fieldId: 'clean-field',
            fieldLabel: 'Clean Field',
            fieldType: 'text',
            value: 'already-good',
          },
          {
            fieldId: 'flagged-text',
            fieldLabel: 'Flagged Text',
            fieldType: 'text',
            requiresHumanReview: true,
            value: 'ai-text-value',
          },
          {
            fieldId: 'flagged-textarea',
            fieldLabel: 'Flagged Textarea',
            fieldType: 'textarea',
            requiresHumanReview: true,
            value: 'ai-textarea-value',
          },
        ],
      },
      {
        sectionId: 'approvers',
        sectionTitle: 'Approvers',
        sectionType: 'repeating',
        minRows: 1,
        maxRows: 3,
        fields: [
          {
            fieldId: 'approver-name',
            fieldLabel: 'Approver Name',
            fieldType: 'text',
            requiresHumanReview: true,
          },
        ],
        rows: [
          { 'approver-name': 'ai-approver-1' },
        ],
      },
      {
        sectionId: 'preferences',
        sectionTitle: 'Preferences',
        sectionType: 'tabbed',
        tabs: [
          {
            tabId: 'communication',
            tabTitle: 'Communication',
            fields: [
              {
                fieldId: 'preferred-channel',
                fieldLabel: 'Preferred Channel',
                fieldType: 'text',
                requiresHumanReview: true,
                value: 'ai-channel',
              },
            ],
          },
        ],
      },
    ],
  };
}

async function writeFixture(testInfo, fileBaseName, formData) {
  const filePath = testInfo.outputPath(fileBaseName);
  await fs.writeFile(filePath, `${JSON.stringify(formData, null, 2)}\n`, 'utf8');
  return filePath;
}

test.describe('requiresHumanReview lifecycle', () => {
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
      window.confirm = () => true;
    });

    await page.goto('/index.html');
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('Load surfaces the review badge, flagged fields, and disables submit', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewInitial });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await expect(page.locator('#review-badge')).toBeVisible();
    await expect(page.locator('#review-badge-count')).toHaveText('4 fields still need review');
    await expect(page.locator('#confirm-all-button')).toBeVisible();
    await expect(page.locator('#mark-complete-button')).toBeDisabled();
    await expect(page.locator('#save-button')).toBeEnabled();

    const cleanField = page.locator('.field[data-field-id="clean-field"]');
    await expect(cleanField).not.toHaveClass(/is-ai-suggested/);
    await expect(cleanField.locator('.field-review')).toHaveCount(0);

    const flaggedText = page.locator('.field[data-field-id="flagged-text"]');
    await expect(flaggedText).toHaveClass(/is-ai-suggested/);
    await expect(flaggedText.locator('.field-review-text')).toHaveText('AI-suggested — please confirm or edit.');
    await expect(flaggedText.locator('.field-review-accept')).toHaveText('Accept');

    const flaggedTextarea = page.locator('.field[data-field-id="flagged-textarea"]');
    await expect(flaggedTextarea).toHaveClass(/is-ai-suggested/);

    const flaggedRepeating = page.locator('.field[data-field-id="approver-name"][data-row-index="0"]');
    await expect(flaggedRepeating).toHaveClass(/is-ai-suggested/);

    const flaggedTab = page.locator('.field[data-field-id="preferred-channel"]');
    await expect(flaggedTab).toHaveClass(/is-ai-suggested/);

    await expect(page.locator('.field.is-ai-suggested')).toHaveCount(4);
  });

  test('Per-field Accept clears that single flag and decrements the badge', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewPerFieldAccept });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await page.locator('.field[data-field-id="flagged-text"] .field-review-accept').click();

    const flaggedText = page.locator('.field[data-field-id="flagged-text"]');
    await expect(flaggedText).not.toHaveClass(/is-ai-suggested/);
    await expect(flaggedText.locator('.field-review')).toHaveCount(0);
    await expect(page.locator('input[name="flagged-text"]')).toHaveValue('ai-text-value');

    await expect(page.locator('#review-badge-count')).toHaveText('3 fields still need review');
    await expect(page.locator('.field.is-ai-suggested')).toHaveCount(3);
    await expect(page.locator('#mark-complete-button')).toBeDisabled();
  });

  test('Typing into a flagged field clears its flag', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewEditClears });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    const textarea = page.locator('textarea[name="flagged-textarea"]');
    await textarea.fill('human-rewritten value');

    const flaggedTextarea = page.locator('.field[data-field-id="flagged-textarea"]');
    await expect(flaggedTextarea).not.toHaveClass(/is-ai-suggested/);
    await expect(flaggedTextarea.locator('.field-review')).toHaveCount(0);

    await expect(page.locator('#review-badge-count')).toHaveText('3 fields still need review');
    await expect(page.locator('.field.is-ai-suggested')).toHaveCount(3);

    const flaggedText = page.locator('.field[data-field-id="flagged-text"]');
    await expect(flaggedText).toHaveClass(/is-ai-suggested/);
  });

  test('Confirm all reviewed clears every flag and unblocks submit', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewConfirmAll });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await page.locator('#confirm-all-button').click();

    await expect(page.locator('.field.is-ai-suggested')).toHaveCount(0);
    await expect(page.locator('.field-review')).toHaveCount(0);
    await expect(page.locator('#review-badge')).toBeHidden();
    await expect(page.locator('#mark-complete-button')).toBeEnabled();
  });

  test('Mark Feedback as Complete is blocked while any flag remains, after partial accept', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewSubmitBlocked });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await expect(page.locator('#mark-complete-button')).toBeDisabled();

    await page.locator('.field[data-field-id="flagged-text"] .field-review-accept').click();
    await page.locator('.field[data-field-id="flagged-textarea"] .field-review-accept').click();
    await page.locator('.field[data-field-id="approver-name"][data-row-index="0"] .field-review-accept').click();

    await expect(page.locator('#mark-complete-button')).toBeDisabled();
    await expect(page.locator('#review-badge-count')).toHaveText('1 field still needs review');

    await page.locator('.field[data-field-id="preferred-channel"] .field-review-accept').click();

    await expect(page.locator('#review-badge')).toBeHidden();
    await expect(page.locator('#mark-complete-button')).toBeEnabled();
  });

  test('Plain Save preserves requiresHumanReview flags in the written JSON', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewDraftPreserves });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#save-button').click();
    const download = await downloadPromise;
    const savedPath = testInfo.outputPath('draft-' + download.suggestedFilename());
    await download.saveAs(savedPath);

    const savedForm = JSON.parse(await fs.readFile(savedPath, 'utf8'));
    const applicantFields = savedForm.sections.find((s) => s.sectionId === 'applicant').fields;
    expect(applicantFields.find((f) => f.fieldId === 'flagged-text').requiresHumanReview).toBe(true);
    expect(applicantFields.find((f) => f.fieldId === 'flagged-textarea').requiresHumanReview).toBe(true);

    const approverField = savedForm.sections.find((s) => s.sectionId === 'approvers').fields[0];
    expect(approverField.requiresHumanReview).toBe(true);

    const tabFields = savedForm.sections.find((s) => s.sectionId === 'preferences').tabs[0].fields;
    expect(tabFields.find((f) => f.fieldId === 'preferred-channel').requiresHumanReview).toBe(true);
  });

  test('Mark Feedback as Complete purges every requiresHumanReview flag from the written JSON', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.reviewSubmitPurges });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await page.locator('#confirm-all-button').click();

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#mark-complete-button').click();
    const download = await downloadPromise;
    const savedPath = testInfo.outputPath('submitted-' + download.suggestedFilename());
    await download.saveAs(savedPath);

    const savedText = await fs.readFile(savedPath, 'utf8');
    expect(savedText).not.toContain('"requiresHumanReview"');

    const savedForm = JSON.parse(savedText);
    expect(savedForm.status).toBe('submitted');

    const allFieldDefs = [];
    for (const section of savedForm.sections) {
      if (Array.isArray(section.fields)) allFieldDefs.push(...section.fields);
      if (Array.isArray(section.tabs)) {
        for (const tab of section.tabs) {
          if (Array.isArray(tab.fields)) allFieldDefs.push(...tab.fields);
        }
      }
    }
    for (const field of allFieldDefs) {
      expect(field).not.toHaveProperty('requiresHumanReview');
    }
  });
});

test.describe('purgeRequiresHumanReviewFlags pure function', () => {
  test.beforeEach(async ({ page }) => {
    const consoleErrors = [];
    consoleErrorsByPage.set(page, consoleErrors);
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/index.html');
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('Strips requiresHumanReview from every field across all section types without mutating input', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.purgePure });

    const inputData = buildAiPrefilledFixture();

    const { resultSerialized, inputSerialized, resultIsSameReference } = await page.evaluate((data) => {
      const before = JSON.stringify(data);
      const result = window.__batchValidation.purgeRequiresHumanReviewFlags(data);
      return {
        resultSerialized: JSON.stringify(result),
        inputSerialized: JSON.stringify(data),
        resultIsSameReference: result === data,
      };
    }, inputData);

    expect(resultIsSameReference).toBe(false);
    expect(resultSerialized).not.toContain('"requiresHumanReview"');
    expect(inputSerialized).toContain('"requiresHumanReview":true');

    const parsedResult = JSON.parse(resultSerialized);
    const applicantFields = parsedResult.sections.find((s) => s.sectionId === 'applicant').fields;
    expect(applicantFields.find((f) => f.fieldId === 'clean-field').value).toBe('already-good');
    expect(applicantFields.find((f) => f.fieldId === 'flagged-text').value).toBe('ai-text-value');
    expect(applicantFields.find((f) => f.fieldId === 'flagged-text')).not.toHaveProperty('requiresHumanReview');

    const approverSection = parsedResult.sections.find((s) => s.sectionId === 'approvers');
    expect(approverSection.fields[0]).not.toHaveProperty('requiresHumanReview');
    expect(approverSection.rows[0]['approver-name']).toBe('ai-approver-1');

    const tabFields = parsedResult.sections.find((s) => s.sectionId === 'preferences').tabs[0].fields;
    expect(tabFields[0]).not.toHaveProperty('requiresHumanReview');
    expect(tabFields[0].value).toBe('ai-channel');
  });

  test('Returns a deep clone when the form has no flagged fields', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.purgeIdempotent });

    const cleanForm = {
      formTitle: 'Already Clean',
      sections: [
        {
          sectionId: 'only-section',
          sectionTitle: 'Only Section',
          sectionType: 'standard',
          fields: [
            { fieldId: 'field-a', fieldLabel: 'Field A', fieldType: 'text', value: 'a' },
          ],
        },
      ],
    };

    const { equal, sameReference } = await page.evaluate((data) => {
      const result = window.__batchValidation.purgeRequiresHumanReviewFlags(data);
      return {
        equal: JSON.stringify(result) === JSON.stringify(data),
        sameReference: result === data,
      };
    }, cleanForm);

    expect(equal).toBe(true);
    expect(sameReference).toBe(false);
  });
});

test.describe('Submitted-form regression guard', () => {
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
      window.confirm = () => true;
    });

    await page.goto('/index.html');
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('Re-loading a freshly-submitted form whose prefill carried requiresHumanReview flags shows an empty pre-fill issues panel', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.submittedRegression });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await expect(page.locator('#review-badge')).toBeVisible();

    await page.locator('#confirm-all-button').click();
    await expect(page.locator('#review-badge')).toBeHidden();
    await expect(page.locator('#mark-complete-button')).toBeEnabled();

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#mark-complete-button').click();
    const download = await downloadPromise;
    const submittedPath = testInfo.outputPath('submitted-' + download.suggestedFilename());
    await download.saveAs(submittedPath);

    const submittedText = await fs.readFile(submittedPath, 'utf8');
    expect(submittedText).not.toContain('"requiresHumanReview"');
    const submittedJson = JSON.parse(submittedText);
    expect(submittedJson.status).toBe('submitted');

    await page.goto('/index.html');
    await openFormWithFallback(page, submittedPath);

    await expect(page.locator('#file-name')).toContainText('ai-prefilled');
    await expect(page.locator('#prefill-issues')).toBeHidden();
    await expect(page.locator('#prefill-issues-groups')).toBeEmpty();
    await expect(page.locator('#prefill-issues-badge')).toBeHidden();
    await expect(page.locator('#review-badge')).toBeHidden();
    await expect(page.locator('.field.is-ai-suggested')).toHaveCount(0);
    await expect(page.locator('.field-review')).toHaveCount(0);
    await expect(page.locator('#status-pill')).toHaveAttribute('data-status', 'submitted');
  });

  test('Validation summary adopts the submitted state when a clean submitted form re-opens', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.summarySubmittedState });

    const fixturePath = await writeFixture(testInfo, 'ai-prefilled.form.json', buildAiPrefilledFixture());
    await openFormWithFallback(page, fixturePath);

    await page.locator('#confirm-all-button').click();
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#mark-complete-button').click();
    const download = await downloadPromise;
    const submittedPath = testInfo.outputPath('submitted-' + download.suggestedFilename());
    await download.saveAs(submittedPath);

    await page.goto('/index.html');
    await openFormWithFallback(page, submittedPath);

    const summary = page.locator('#validation-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toHaveClass(/is-submitted/);
    await expect(summary).not.toHaveClass(/is-clean/);
    await expect(summary).not.toHaveClass(/has-errors/);
    await expect(page.locator('#validation-summary-headline')).toHaveText('Form submitted.');
  });
});
