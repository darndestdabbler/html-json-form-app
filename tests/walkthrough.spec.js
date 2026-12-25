// @ts-check
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

// The walkthrough field: steps drawn from data, never from authored HTML.

const SAMPLE_PATH = path.resolve(__dirname, '..', 'renderer', 'samples', 'walkthrough.form.json');
const SAMPLE = JSON.parse(fs.readFileSync(SAMPLE_PATH, 'utf8'));
const SAMPLE_STEPS = SAMPLE.sections[0].fields[0].steps;

// A 1x1 PNG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const REFUSED = 'This image was not loaded: its address is not one a form may use.';
const FAILED = 'This image could not be loaded.';

const step = (stepId, src, extra = {}) =>
  ({ stepId, title: `Title of ${stepId}`, image: { src, alt: `Alt of ${stepId}` }, ...extra });

const formWith = (...fields) => ({
  formTitle: 'Walkthrough probe',
  formVersion: '1.0',
  status: 'blank',
  sections: [{ sectionId: 'main', sectionTitle: 'Main', sectionType: 'standard', fields }],
});

const walkthrough = (steps, extra = {}) =>
  ({ fieldId: 'flow', fieldLabel: 'The flow', fieldType: 'walkthrough', steps, ...extra });

/** Opens a form through Open Form, as a person does. */
async function openForm(page, form) {
  await page.addInitScript(() => {
    // @ts-ignore
    delete window.showOpenFilePicker;
    // @ts-ignore
    delete window.showSaveFilePicker;
  });
  await page.goto('/index.html');
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#open-button').click();
  await (await chooserPromise).setFiles({
    name: 'probe.form.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(form)),
  });
  await expect(page.locator('#form-sections')).toBeVisible();
}

async function save(page, buttonSelector) {
  const downloadPromise = page.waitForEvent('download');
  await page.locator(buttonSelector).click();
  return JSON.parse(fs.readFileSync(await (await downloadPromise).path(), 'utf8'));
}

test.describe('walkthrough field', () => {
  test('shows the label, then every step in order with its number, title, image and caption', async ({ page }) => {
    await openForm(page, SAMPLE);

    const list = page.getByRole('list', { name: SAMPLE.sections[0].fields[0].fieldLabel });
    const items = list.getByRole('listitem');
    await expect(items).toHaveCount(SAMPLE_STEPS.length);

    for (const [index, { title, image, video, caption }] of SAMPLE_STEPS.entries()) {
      const item = items.nth(index);
      await expect(item.locator('.walkthrough-title')).toHaveText(`Step ${index + 1} ${title}`);
      const img = item.getByRole('img', { name: (image || video.poster).alt, exact: true });
      await expect(img).toBeVisible();
      await expect.poll(() => img.evaluate((/** @type {HTMLImageElement} */ el) => el.naturalWidth)).toBeGreaterThan(0);
      if (caption) await expect(item.locator('.walkthrough-caption')).toHaveText(caption);
      else await expect(item.locator('.walkthrough-caption')).toHaveCount(0);
    }
  });

  test('a recording shows its poster with a play mark, its description and no player', async ({ page }) => {
    await openForm(page, SAMPLE);
    const index = SAMPLE_STEPS.findIndex(({ video }) => video);
    const { description, poster } = SAMPLE_STEPS[index].video;
    const item = page.locator('.walkthrough-step').nth(index);
    await expect(item.getByRole('button', { name: `View step ${index + 1}, a recording, in the slide show: ${poster.alt}` })).toBeVisible();
    await expect(item.locator('.walkthrough-play-mark')).toBeVisible();
    await expect(item.locator('.walkthrough-description')).toBeVisible();
    await expect(item.locator('.walkthrough-description')).toHaveText(description, { useInnerText: true });
    await expect(page.locator('video')).toHaveCount(0);
    await expect(page.locator('.walkthrough-play-mark')).toHaveCount(1);
  });

  test('a recording with a refused address shows its poster, description and a message, and no button', async ({ page }) => {
    const refused = ['data:video/webm;base64,GkXfow==', 'http://refused.example/a.webm', '//refused.example/a.webm', 'javascript:alert(1)'];
    await openForm(page, formWith(walkthrough(refused.map((src, index) => ({
      stepId: `refused-${index}`,
      title: 'Watch',
      video: { src, contentType: 'video/webm', description: '<b>What</b> happens', poster: { src: PNG, alt: 'The poster' } },
    })))));
    const items = page.locator('.walkthrough-step');
    await expect(items).toHaveCount(refused.length);
    for (const [index, src] of refused.entries()) {
      const item = items.nth(index);
      await expect(item.getByRole('img', { name: 'The poster' }), src).toBeVisible();
      await expect(item, src).toContainText('This recording was not loaded: its address is not one a form may use.');
      await expect(item.locator('.walkthrough-description'), src).toHaveText('<b>What</b> happens');
      await expect(item.locator('button, .walkthrough-address'), src).toHaveCount(0);
    }
  });

  test('an image wider than the form is drawn no wider than its step', async ({ page }) => {
    await page.setViewportSize({ width: 600, height: 800 });
    await openForm(page, SAMPLE);
    const img = page.locator('.walkthrough-image').first();
    await expect.poll(() => img.evaluate((/** @type {HTMLImageElement} */ el) => el.naturalWidth)).toBe(1000);
    const { image, item } = await img.evaluate((el) => ({
      image: el.getBoundingClientRect().right,
      item: /** @type {Element} */ (el.closest('.walkthrough-step')).getBoundingClientRect().right,
    }));
    expect(image).toBeLessThanOrEqual(item);
  });

  test('loads https:, data: and relative addresses, and refuses every other src', async ({ page }) => {
    const requested = [];
    page.on('request', (request) => requested.push(request.url()));
    page.on('dialog', (dialog) => { throw new Error(`a dialog opened: ${dialog.message()}`); });
    await page.route('https://images.example/**', (route) => route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(PNG.split(',')[1], 'base64'),
    }));

    const allowed = ['https://images.example/one.png', PNG, 'samples/media/expense-1-open.png'];
    const refused = [
      'javascript:alert(1)',
      'java\nscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
      'http://refused.example/one.png',
      '//refused.example/one.png',
      'file:///C:/refused.png',
    ];
    await openForm(page, formWith(walkthrough([
      ...allowed.map((src, index) => step(`allowed-${index}`, src)),
      ...refused.map((src, index) => step(`refused-${index}`, src)),
    ])));

    const items = page.locator('.walkthrough-step');
    await expect(items).toHaveCount(allowed.length + refused.length);
    for (const index of allowed.keys()) {
      const img = items.nth(index).locator('img');
      await expect.poll(() => img.evaluate((/** @type {HTMLImageElement} */ el) => el.naturalWidth), allowed[index]).toBeGreaterThan(0);
    }
    for (const [index, src] of refused.entries()) {
      const item = items.nth(allowed.length + index);
      await expect(item.locator('img'), src).toHaveCount(0);
      await expect(item, src).toContainText(`Alt of refused-${index}`);
      await expect(item, src).toContainText(REFUSED);
    }
    expect(requested.filter((url) => /refused|^data:text|svg/.test(url))).toEqual([]);
  });

  test('an image that fails to load shows its alt and a message, and the form still works', async ({ page }) => {
    await openForm(page, formWith(
      walkthrough([step('gone', 'samples/media/no-such-image.png'), step('fine', PNG)]),
      { fieldId: 'answer', fieldLabel: 'Answer', fieldType: 'text', value: '' },
    ));
    const [gone, fine] = [page.locator('.walkthrough-step').nth(0), page.locator('.walkthrough-step').nth(1)];
    await expect(gone).toContainText(FAILED);
    await expect(gone).toContainText('Alt of gone');
    await expect(gone.locator('img')).toHaveCount(0);
    await expect(fine.locator('img')).toBeVisible();
    await page.getByLabel('Answer').fill('Still here');
    expect((await save(page, '#save-button')).sections[0].fields[1].value).toBe('Still here');
  });

  test('markup in a title, a caption or an alt is shown as text', async ({ page }) => {
    const markup = '<img src=x onerror="window.ran = true"><b>bold</b>';
    await openForm(page, formWith(walkthrough([
      { stepId: 'one', title: markup, image: { src: 'javascript:void 0', alt: markup }, caption: markup },
    ])));
    const item = page.locator('.walkthrough-step');
    await expect(item.locator('.walkthrough-title')).toHaveText(`Step 1 ${markup}`);
    await expect(item.locator('.walkthrough-caption')).toHaveText(markup);
    await expect(item.locator('.walkthrough-missing-alt')).toHaveText(markup);
    await expect(item.locator('img, b')).toHaveCount(0);
    expect(await page.evaluate(() => 'ran' in window)).toBe(false);
  });

  test('Save and Mark Feedback as Complete keep the field unchanged, sha256 included', async ({ page }) => {
    await openForm(page, SAMPLE);
    const field = SAMPLE.sections[0].fields[0];
    expect(field.steps[0].image.sha256).toMatch(/^[0-9a-f]{64}$/);

    expect((await save(page, '#save-button')).sections[0].fields[0]).toEqual(field);

    await page.getByRole('radio', { name: 'Yes, as shown' }).check();
    const completed = await save(page, '#mark-complete-button');
    expect(completed.status).toBe('submitted');
    expect(completed.sections[0].fields[0]).toEqual(field);
  });

  test('renderer.submitted carries the field unchanged, sha256 included', async ({ page }) => {
    await page.route('**/__test-host.html', (route) => route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><iframe id="r" src="/index.html?embedded=1"></iframe>',
    }));
    await page.goto('/__test-host.html');
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();

    /** Posts to the renderer and resolves with its answer. */
    const ask = (message, answer) => page.evaluate(([message, answer]) => new Promise((resolve) => {
      window.addEventListener('message', function onMessage({ data }) {
        if (data.type !== answer) return;
        window.removeEventListener('message', onMessage);
        resolve(data);
      });
      const iframe = /** @type {HTMLIFrameElement} */ (document.getElementById('r'));
      iframe.contentWindow?.postMessage({ protocolVersion: 1, ...message }, window.location.origin);
    }), /** @type {const} */ ([message, answer]));

    const definition = structuredClone(SAMPLE);
    definition.sections[0].fields[1].value = 'yes';
    await ask({ type: 'host.hello' }, 'renderer.ready');
    await ask({ type: 'host.loadForm', definition }, 'renderer.formLoaded');
    const submitted = await ask({ type: 'host.requestSubmit' }, 'renderer.submitted');
    expect(submitted.protocolVersion).toBe(1);
    expect(submitted.data.sections[0].fields[0]).toEqual(SAMPLE.sections[0].fields[0]);
  });

  test('visibleWhen hides and shows the field as the answer changes, and visible: false hides it', async ({ page }) => {
    await openForm(page, formWith(
      { fieldId: 'show', fieldLabel: 'Show the flow', fieldType: 'checkbox', value: false },
      walkthrough([step('one', PNG)], { visibleWhen: { fieldId: 'show', operator: 'equals', value: true } }),
      walkthrough([step('two', PNG)], { fieldId: 'never', visible: false }),
    ));
    const flow = page.locator('[data-field-id="flow"]');
    const checkbox = page.getByRole('checkbox', { name: 'Show the flow' });
    await expect(flow).toBeHidden();
    await checkbox.check();
    await expect(flow).toBeVisible();
    await checkbox.uncheck();
    await expect(flow).toBeHidden();
    await expect(page.locator('[data-field-id="never"]')).toBeHidden();
  });
});
