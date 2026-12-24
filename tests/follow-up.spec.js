// @ts-check
const fs = require('fs/promises');
const { test, expect } = require('@playwright/test');

const NOTES = {
  answered: 'Which regions do you deliver to?',
  markup: '<b>bold</b> & <script>alert(1)</script>',
  optional: 'Leave this blank only if you have no insurance.',
  column: 'Give the full product name, not a code.',
  htmlBlock: 'This note must not show.',
};

const consoleErrorsByPage = new WeakMap();

function buildFollowUpFixture() {
  return {
    formTitle: 'Follow-up Fixture',
    formDescription: 'Fixture exercising the followUp lifecycle.',
    status: 'in-progress',
    sections: [
      {
        sectionId: 'main',
        sectionTitle: 'Main',
        sectionType: 'standard',
        fields: [
          {
            fieldId: 'answered',
            fieldLabel: 'Delivery',
            fieldType: 'text',
            value: 'Regional delivery',
            followUp: { note: NOTES.answered },
          },
          {
            fieldId: 'markup-note',
            fieldLabel: 'Markup Note',
            fieldType: 'text',
            value: 'x',
            followUp: { note: NOTES.markup },
          },
          {
            fieldId: 'info-block',
            fieldLabel: 'Info',
            fieldType: 'html-block',
            questionHtml: '<p>Read this first.</p>',
            followUp: { note: NOTES.htmlBlock },
          },
          {
            fieldId: 'optional-blank',
            fieldLabel: 'Insurance',
            fieldType: 'textarea',
            value: '',
            followUp: { note: NOTES.optional },
          },
        ],
      },
      {
        sectionId: 'items',
        sectionTitle: 'Items',
        sectionType: 'repeating',
        minRows: 1,
        maxRows: 5,
        fields: [
          {
            fieldId: 'item-name',
            fieldLabel: 'Item Name',
            fieldType: 'text',
            followUp: { note: NOTES.column },
          },
        ],
        rows: [
          { 'item-name': 'PX-1' },
          { 'item-name': 'PX-2' },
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

async function openFormWithFallback(page, filePath) {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#open-button').click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

async function openFixture(page, testInfo) {
  const fixturePath = await writeFixture(testInfo, 'follow-up.form.json', buildFollowUpFixture());
  await openFormWithFallback(page, fixturePath);
  await expect(page.locator('.field-follow-up').first()).toBeVisible();
}

async function saveWith(page, testInfo, buttonSelector, prefix) {
  const downloadPromise = page.waitForEvent('download');
  await page.locator(buttonSelector).click();
  const download = await downloadPromise;
  const savedPath = testInfo.outputPath(prefix + download.suggestedFilename());
  await download.saveAs(savedPath);
  return savedPath;
}

function field(page, fieldId, rowIndex) {
  const rowPart = rowIndex === undefined ? '' : `[data-row-index="${rowIndex}"]`;
  return page.locator(`.field[data-field-id="${fieldId}"]${rowPart}`);
}

test.describe('followUp lifecycle', () => {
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

  test('The callout shows "Follow-up: " and the note, and markup in a note shows as text', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    const answered = field(page, 'answered');
    await expect(answered.locator('.field-follow-up-text')).toHaveText(`Follow-up: ${NOTES.answered}`);
    await expect(answered.locator('.field-follow-up-action')).toHaveText('No change needed');

    const calloutId = await answered.locator('.field-follow-up').getAttribute('id');
    expect(calloutId).toBeTruthy();
    const describedBy = await page.locator('input[name="answered"]').getAttribute('aria-describedby');
    expect((describedBy || '').split(' ')).toContain(calloutId);

    const markup = field(page, 'markup-note');
    await expect(markup.locator('.field-follow-up-note')).toHaveText(NOTES.markup);
    await expect(markup.locator('.field-follow-up b')).toHaveCount(0);
    await expect(markup.locator('.field-follow-up script')).toHaveCount(0);
  });

  test('Typing in the field addresses it and the note stays under "Addressed: "', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    await page.locator('input[name="answered"]').fill('North and East regions');

    const answered = field(page, 'answered');
    await expect(answered.locator('.field-follow-up-text')).toHaveText(`Addressed: ${NOTES.answered}`);
    await expect(answered.locator('.field-follow-up-action')).toHaveText('Reopen');
    await expect(answered.locator('.field-follow-up')).toHaveClass(/is-addressed/);
  });

  test('No change needed addresses it and Reopen opens it again, by click', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    const optional = field(page, 'optional-blank');
    const action = optional.locator('.field-follow-up-action');

    await action.click();
    await expect(optional.locator('.field-follow-up-text')).toHaveText(`Addressed: ${NOTES.optional}`);
    await expect(action).toHaveText('Reopen');
    await expect(page.locator('#status-text')).toHaveText(/in progress/i);
    await expect(page.locator('#save-button')).toBeEnabled();

    await action.click();
    await expect(optional.locator('.field-follow-up-text')).toHaveText(`Follow-up: ${NOTES.optional}`);
    await expect(action).toHaveText('No change needed');
  });

  test('No change needed and Reopen work from the keyboard', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    const optional = field(page, 'optional-blank');
    const action = optional.locator('.field-follow-up-action');

    // Tab from the field's control reaches the callout's native button.
    await page.locator('textarea[name="optional-blank"]').focus();
    await page.keyboard.press('Tab');
    await expect(action).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(optional.locator('.field-follow-up-text')).toHaveText(`Addressed: ${NOTES.optional}`);
    await expect(action).toBeFocused();

    await page.keyboard.press('Space');
    await expect(optional.locator('.field-follow-up-text')).toHaveText(`Follow-up: ${NOTES.optional}`);
  });

  test('Save writes followUp.addressed with the note unchanged, and reloading shows it addressed', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    await field(page, 'answered').locator('.field-follow-up-action').click();
    const savedPath = await saveWith(page, testInfo, '#save-button', 'draft-');

    const saved = JSON.parse(await fs.readFile(savedPath, 'utf8'));
    const mainFields = saved.sections.find((s) => s.sectionId === 'main').fields;
    expect(mainFields.find((f) => f.fieldId === 'answered').followUp).toEqual({ note: NOTES.answered, addressed: true });
    expect(mainFields.find((f) => f.fieldId === 'optional-blank').followUp).toEqual({ note: NOTES.optional });

    await openFormWithFallback(page, savedPath);
    await expect(field(page, 'answered').locator('.field-follow-up-text')).toHaveText(`Addressed: ${NOTES.answered}`);
    await expect(field(page, 'optional-blank').locator('.field-follow-up-text')).toHaveText(`Follow-up: ${NOTES.optional}`);
  });

  test('With only follow-ups open, Mark Feedback as Complete is enabled and keeps every followUp', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    await expect(page.locator('#mark-complete-button')).toBeEnabled();
    const savedPath = await saveWith(page, testInfo, '#mark-complete-button', 'submitted-');

    const saved = JSON.parse(await fs.readFile(savedPath, 'utf8'));
    expect(saved.status).toBe('submitted');

    const fixture = buildFollowUpFixture();
    for (const section of fixture.sections) {
      const savedSection = saved.sections.find((s) => s.sectionId === section.sectionId);
      for (const definition of section.fields) {
        const savedField = savedSection.fields.find((f) => f.fieldId === definition.fieldId);
        expect(savedField.followUp, definition.fieldId).toEqual(definition.followUp);
      }
    }
  });

  test('The summary line counts open follow-ups', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    // answered, markup-note, optional-blank and the item-name column.
    await expect(page.locator('#validation-summary-detail')).toContainText('4 follow-ups still open.');

    await field(page, 'answered').locator('.field-follow-up-action').click();
    await expect(page.locator('#validation-summary-detail')).toContainText('3 follow-ups still open.');

    await field(page, 'markup-note').locator('.field-follow-up-action').click();
    await field(page, 'optional-blank').locator('.field-follow-up-action').click();
    await expect(page.locator('#validation-summary-detail')).toContainText('1 follow-up still open.');

    await field(page, 'item-name', 0).locator('.field-follow-up-action').click();
    await expect(page.locator('#validation-summary-detail')).not.toContainText('still open');
  });

  test('A follow-up on a repeating column counts once, and one on an html-block shows nothing', async ({ page }, testInfo) => {
    await openFixture(page, testInfo);

    await expect(field(page, 'item-name', 0).locator('.field-follow-up-text')).toHaveText(`Follow-up: ${NOTES.column}`);
    await expect(field(page, 'item-name', 1).locator('.field-follow-up-text')).toHaveText(`Follow-up: ${NOTES.column}`);
    await expect(page.locator('#validation-summary-detail')).toContainText('4 follow-ups still open.');

    // Addressing it in one row addresses the column.
    await field(page, 'item-name', 1).locator('input').fill('Paper, A4');
    await expect(field(page, 'item-name', 0).locator('.field-follow-up-text')).toHaveText(`Addressed: ${NOTES.column}`);
    await expect(field(page, 'item-name', 1).locator('.field-follow-up-text')).toHaveText(`Addressed: ${NOTES.column}`);
    await expect(page.locator('#validation-summary-detail')).toContainText('3 follow-ups still open.');

    await expect(field(page, 'info-block').locator('.field-follow-up')).toHaveCount(0);
    await expect(page.getByText(NOTES.htmlBlock)).toHaveCount(0);
  });
});

test.describe('collectAttentionItems pure function', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/index.html');
  });

  test('Returns each of the four reasons, counts a column once, and skips hidden and locked fields', async ({ page }) => {
    const result = await page.evaluate(() => {
      const base = { sectionId: 's', tabId: '', rowIndex: null, error: null, isConditionallyHidden: false, isLocked: false };
      const entries = [
        { ...base, fieldId: 'req', field: { fieldId: 'req', fieldType: 'text', required: true }, value: '', error: 'This field is required.' },
        { ...base, fieldId: 'bad', field: { fieldId: 'bad', fieldType: 'text' }, value: 'x', error: 'Please enter at least 2 characters.' },
        { ...base, fieldId: 'ai', field: { fieldId: 'ai', fieldType: 'text', requiresHumanReview: true }, value: 'v' },
        { ...base, fieldId: 'fu', field: { fieldId: 'fu', fieldType: 'text', followUp: { note: 'Why?' } }, value: '' },
        { ...base, fieldId: 'done', field: { fieldId: 'done', fieldType: 'text', followUp: { note: 'Ok', addressed: true } }, value: 'y' },
        { ...base, fieldId: 'fine', field: { fieldId: 'fine', fieldType: 'text', required: true }, value: 'z' },
        { ...base, fieldId: 'hidden', field: { fieldId: 'hidden', fieldType: 'text', required: true }, value: '', error: 'This field is required.', isConditionallyHidden: true },
        { ...base, fieldId: 'locked', field: { fieldId: 'locked', fieldType: 'text', required: true }, value: '', isLocked: true },
        { ...base, fieldId: 'block', field: { fieldId: 'block', fieldType: 'html-block', followUp: { note: 'No' } }, value: undefined },
        { ...base, sectionId: 'rep', fieldId: 'col', rowIndex: 0, field: { fieldId: 'col', fieldType: 'text', required: true }, value: '' },
        { ...base, sectionId: 'rep', fieldId: 'col', rowIndex: 1, field: { fieldId: 'col', fieldType: 'text', required: true }, value: '' },
      ];
      const repeatingErrors = [{ sectionId: 'rep', kind: 'min', message: 'Add at least 3 rows.' }];
      return window.__navigationAttention.collectAttentionItems(entries, repeatingErrors);
    });

    const byField = Object.fromEntries(result.map((item) => [`${item.sectionId}:${item.fieldId}`, item.reasons]));
    expect(byField).toEqual({
      's:req': ['required'],
      's:bad': ['invalid'],
      's:ai': ['review'],
      's:fu': ['followUp'],
      'rep:col': ['required'],
      'rep:': ['invalid'],
    });
  });
});
