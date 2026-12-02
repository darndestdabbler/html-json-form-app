// @ts-check
const fs = require('fs/promises');
const path = require('path');
const { test, expect } = require('@playwright/test');

const SAMPLE_FILE = 'renderer/samples/access-coded-sample.form.json';
const SAMPLE_SOURCE_PATH = path.resolve(
  __dirname, '..', 'renderer', 'samples', 'access-coded-sample.form.json'
);

// The unhashed GUID whose SHA-256 is embedded in the fixture above.
// Kept here (and in docs/session-sets/access-code-gate/activity-log.json
// per the session-1 record) so manual review and automated tests can
// exercise the unlock path with a known-good value.
const SAMPLE_CODE = 'b3a8c5f6-2d7e-4f1a-9b0c-5e2d8a1f3b04';
const SAMPLE_HASH = 'b8810dd487ebbb401fcf351cb8658f26565d68e1e7feb93ce68c27f9cb1cccb4';

const TEST_IDS = {
  constantTimeUnit: 'access-code-gate:constant-time-equals-unit',
  hashUnit: 'access-code-gate:compute-access-code-hash-unit',
  verifyUnit: 'access-code-gate:verify-access-code-unit',
  lockedSectionHiddenOnLoad: 'access-code-gate:locked-section-hidden-on-load',
  pasteFlowUnlocks: 'access-code-gate:paste-flow-unlocks',
  mismatchShowsGenericMessage: 'access-code-gate:mismatch-shows-generic-message',
  urlParamAutoUnlock: 'access-code-gate:url-param-auto-unlock',
  urlParamMismatchFallsThrough: 'access-code-gate:url-param-mismatch-falls-through',
  noGateBlockOnUngatedForm: 'access-code-gate:no-gate-block-on-ungated-form',
  escClearsInput: 'access-code-gate:esc-clears-input',
  emptyInputSubmissionMessage: 'access-code-gate:empty-input-submission-message',
  enterKeySubmits: 'access-code-gate:enter-key-submits',
  lockAllSectionsBranch: 'access-code-gate:locked-sections-all-branch',
  unlockedAtAfterUnlockSave: 'access-code-gate:unlocked-at-after-unlock-save',
  unlockedAtAbsentBeforeUnlock: 'access-code-gate:unlocked-at-absent-before-unlock',
  focusMovesToRevealedSection: 'access-code-gate:focus-moves-to-revealed-section',
};

const consoleErrorsByPage = new WeakMap();

function attachConsoleCapture(page) {
  const consoleErrors = [];
  consoleErrorsByPage.set(page, consoleErrors);
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
}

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

test.describe('Access-code gate — pure helpers (unit-style via window.__accessCode)', () => {
  test.beforeEach(async ({ page }) => {
    attachConsoleCapture(page);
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

  test('constantTimeEquals covers equal, unequal, length-mismatch, and empty inputs', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.constantTimeUnit });

    const results = await page.evaluate(() => {
      const { constantTimeEquals } = window.__accessCode;
      return {
        equal: constantTimeEquals('abcdef', 'abcdef'),
        unequalSameLength: constantTimeEquals('abcdef', 'abcdee'),
        firstCharDiffers: constantTimeEquals('zbcdef', 'abcdef'),
        lastCharDiffers: constantTimeEquals('abcdez', 'abcdef'),
        differentLengths: constantTimeEquals('abc', 'abcdef'),
        bothEmpty: constantTimeEquals('', ''),
        oneEmpty: constantTimeEquals('', 'abc'),
        nonStringA: constantTimeEquals(null, 'abc'),
        nonStringB: constantTimeEquals('abc', undefined),
        caseSensitive: constantTimeEquals('ABCDEF', 'abcdef'),
      };
    });

    expect(results.equal).toBe(true);
    expect(results.unequalSameLength).toBe(false);
    expect(results.firstCharDiffers).toBe(false);
    expect(results.lastCharDiffers).toBe(false);
    expect(results.differentLengths).toBe(false);
    expect(results.bothEmpty).toBe(true);
    expect(results.oneEmpty).toBe(false);
    expect(results.nonStringA).toBe(false);
    expect(results.nonStringB).toBe(false);
    expect(results.caseSensitive).toBe(false);
  });

  test('computeAccessCodeHash produces 64-char lowercase hex matching a known SHA-256', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.hashUnit });

    const results = await page.evaluate(async ({ code }) => {
      const { computeAccessCodeHash } = window.__accessCode;
      const fixture = await computeAccessCodeHash(code);
      const empty = await computeAccessCodeHash('');
      const nonString = await computeAccessCodeHash(null);
      const known = await computeAccessCodeHash('hello world');
      return { fixture, empty, nonString, known };
    }, { code: SAMPLE_CODE });

    expect(results.fixture).toBe(SAMPLE_HASH);
    expect(results.fixture).toMatch(/^[0-9a-f]{64}$/);
    expect(results.empty).toBe('');
    expect(results.nonString).toBe('');
    // SHA-256("hello world") is a stable, well-known reference value.
    expect(results.known).toBe('b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9');
  });

  test('verifyAccessCode matches the fixture code, rejects wrong code, and rejects malformed input', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.verifyUnit });

    const results = await page.evaluate(async ({ code, hash }) => {
      const { verifyAccessCode } = window.__accessCode;
      return {
        correct: await verifyAccessCode(code, hash),
        wrongCode: await verifyAccessCode('not-the-code', hash),
        emptyCode: await verifyAccessCode('', hash),
        nonStringCode: await verifyAccessCode(null, hash),
        emptyHash: await verifyAccessCode(code, ''),
        uppercaseHashAccepted: await verifyAccessCode(code, hash.toUpperCase()),
      };
    }, { code: SAMPLE_CODE, hash: SAMPLE_HASH });

    expect(results.correct).toBe(true);
    expect(results.wrongCode).toBe(false);
    expect(results.emptyCode).toBe(false);
    expect(results.nonStringCode).toBe(false);
    expect(results.emptyHash).toBe(false);
    expect(results.uppercaseHashAccepted).toBe(true);
  });
});

test.describe('Access-code gate — structural unlock flow', () => {
  test.beforeEach(async ({ page }) => {
    attachConsoleCapture(page);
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

  test('Locked section is absent from the DOM on load, gate prompt is visible', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.lockedSectionHiddenOnLoad });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expect(page.locator('#access-code-gate-message')).toContainText(
      'Please enter the access code we emailed you'
    );

    // Intro section (not gated) renders; private-details (gated) does not.
    await expect(page.locator('#section-intro')).toBeVisible();
    await expect(page.locator('#section-private-details')).toHaveCount(0);

    // Navigation entries for the locked section are hidden too.
    const navButtons = page.locator('#navigation-list .nav-button');
    await expect(navButtons).toHaveCount(1);
    await expect(navButtons.first()).toContainText('Intro');
  });

  test('Paste-flow unlock reveals the gated section and clears the gate', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.pasteFlowUnlocks });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await page.locator('#access-code-input').fill(SAMPLE_CODE);
    await page.locator('#access-code-unlock-button').click();

    await expect(page.locator('#access-code-gate')).toBeHidden();
    await expect(page.locator('#section-private-details')).toBeVisible();
    await expect(page.locator('#navigation-list .nav-button')).toHaveCount(2);
  });

  test('Mismatched code shows a generic non-revealing message and keeps the gate up', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.mismatchShowsGenericMessage });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await page.locator('#access-code-input').fill('definitely-wrong-value');
    await page.locator('#access-code-unlock-button').click();

    const status = page.locator('#access-code-gate-status');
    await expect(status).toHaveText('That code did not match.');
    await expect(status).toHaveClass(/is-mismatch/);

    // The status text never reflects the user's input or hints about the
    // expected hash. Assert that explicitly.
    const statusText = await status.textContent();
    expect(statusText).not.toContain('definitely-wrong-value');
    expect(statusText).not.toContain(SAMPLE_HASH.slice(0, 8));

    // Gate is still in place and private-details is still hidden.
    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expect(page.locator('#section-private-details')).toHaveCount(0);
  });

  test('?code=<correct> auto-unlocks silently and the parameter is cleared from the displayed URL', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.urlParamAutoUnlock });

    // Navigate first with ?code= present, then open the form. We expect the
    // unlock to happen as soon as loadFormData runs.
    await page.goto(`/index.html?code=${encodeURIComponent(SAMPLE_CODE)}&other=keep`);
    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#access-code-gate')).toBeHidden();
    await expect(page.locator('#section-private-details')).toBeVisible();

    // The URL parameter is stripped (history.replaceState) but unrelated
    // params are preserved.
    await expect.poll(() => page.url()).not.toContain('code=');
    expect(page.url()).toContain('other=keep');
  });

  test('?code=<wrong> falls through to the paste/manual flow without auto-unlocking', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.urlParamMismatchFallsThrough });

    await page.goto('/index.html?code=wrong-value');
    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expect(page.locator('#section-private-details')).toHaveCount(0);

    // The mismatch is silent on the URL-param path: no error text surfaces
    // until the user attempts the paste flow.
    await expect(page.locator('#access-code-gate-status')).toHaveText('');

    // The wrong code value is still stripped from the visible URL.
    await expect.poll(() => page.url()).not.toContain('code=');
  });

  test('Opening a form without an accessCode block does not show the gate', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.noGateBlockOnUngatedForm });

    const ungatedPath = path.resolve(
      __dirname, '..', 'renderer', 'samples', 'simple-contact.form.json'
    );
    await openFormWithFallback(page, ungatedPath);

    await expect(page.locator('#access-code-gate')).toBeHidden();
    await expect(page.locator('#section-contact-details')).toBeVisible();
  });

  test('Esc inside the unlock input clears the value and mismatch status', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.escClearsInput });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await page.locator('#access-code-input').fill('typo-typo');
    await page.locator('#access-code-unlock-button').click();
    await expect(page.locator('#access-code-gate-status')).toHaveText('That code did not match.');

    await page.locator('#access-code-input').press('Escape');

    await expect(page.locator('#access-code-input')).toHaveValue('');
    await expect(page.locator('#access-code-gate-status')).toHaveText('');
    await expect(page.locator('#access-code-gate-status')).not.toHaveClass(/is-mismatch/);
  });

  test('Submitting with an empty input shows the distinct "please enter" message, not the mismatch message', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.emptyInputSubmissionMessage });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await expect(page.locator('#access-code-input')).toHaveValue('');
    await page.locator('#access-code-unlock-button').click();

    await expect(page.locator('#access-code-gate-status')).toHaveText('Please enter the access code.');
    await expect(page.locator('#access-code-gate-status')).toHaveClass(/is-mismatch/);

    // Gate stays up; private-details still hidden.
    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expect(page.locator('#section-private-details')).toHaveCount(0);
  });

  test('Pressing Enter inside the unlock input submits and unlocks', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.enterKeySubmits });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await page.locator('#access-code-input').focus();
    await page.locator('#access-code-input').type(SAMPLE_CODE);
    await page.locator('#access-code-input').press('Enter');

    await expect(page.locator('#access-code-gate')).toBeHidden();
    await expect(page.locator('#section-private-details')).toBeVisible();
  });

  test('lockedSections: ["all"] gates every section before unlock and reveals all on unlock', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.lockAllSectionsBranch });

    // Use a runtime-mutated fixture so the ["all"] semantic is exercised
    // without adding a second on-disk sample file.
    await page.route('**/samples/access-coded-all.form.json', async (route) => {
      const original = JSON.parse(await fs.readFile(SAMPLE_SOURCE_PATH, 'utf8'));
      original.accessCode.lockedSections = ['all'];
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(original),
      });
    });

    // Use a tiny harness that loads the mutated form through the renderer's
    // public loadFormData path so the gate setup runs exactly as in
    // production.
    await page.evaluate(async () => {
      const response = await fetch('/samples/access-coded-all.form.json');
      const formData = await response.json();
      // loadFormData is in module scope; we have no direct handle. Reuse the
      // file-input fallback path instead via a synthetic File.
      const file = new File([JSON.stringify(formData)], 'access-coded-all.form.json', {
        type: 'application/json',
      });
      const dt = new DataTransfer();
      dt.items.add(file);
      const input = document.getElementById('fallback-file-input');
      input.files = dt.files;
      input.dispatchEvent(new Event('change'));
    });

    // After load: gate visible, NO sections rendered (everything is locked).
    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expect(page.locator('#form-sections .section-card')).toHaveCount(0);
    await expect(page.locator('#navigation-list .nav-button')).toHaveCount(0);

    // Unlock with the correct code; ALL sections should now render.
    await page.locator('#access-code-input').fill(SAMPLE_CODE);
    await page.locator('#access-code-unlock-button').click();

    await expect(page.locator('#access-code-gate')).toBeHidden();
    await expect(page.locator('#form-sections .section-card')).toHaveCount(2);
    await expect(page.locator('#section-intro')).toBeVisible();
    await expect(page.locator('#section-private-details')).toBeVisible();
  });

  test('After a successful unlock and Save, the saved JSON carries accessCode.unlockedAt as an ISO 8601 UTC timestamp', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.unlockedAtAfterUnlockSave });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    const beforeUnlock = new Date();
    await page.locator('#access-code-input').fill(SAMPLE_CODE);
    await page.locator('#access-code-unlock-button').click();
    await expect(page.locator('#access-code-gate')).toBeHidden();

    const savedPath = await saveDownloadedForm(page, testInfo);
    const saved = await readSavedForm(savedPath);
    const afterSave = new Date();

    expect(saved).toHaveProperty('accessCode');
    expect(saved.accessCode).toHaveProperty('unlockedAt');
    expect(typeof saved.accessCode.unlockedAt).toBe('string');
    expect(saved.accessCode.unlockedAt).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
    );
    const stamped = new Date(saved.accessCode.unlockedAt);
    expect(Number.isNaN(stamped.getTime())).toBe(false);
    // Allow a small skew on either side for test scheduling jitter.
    expect(stamped.getTime()).toBeGreaterThanOrEqual(beforeUnlock.getTime() - 1000);
    expect(stamped.getTime()).toBeLessThanOrEqual(afterSave.getTime() + 1000);

    // The saved JSON must never leak the unhashed code or echo the hash in
    // any field outside the original schema-defined accessCode block.
    const serialized = JSON.stringify(saved);
    expect(serialized).not.toContain(SAMPLE_CODE);
    expect(saved.accessCode.hashAlgorithm).toBe('SHA-256');
    expect(saved.accessCode.hash).toBe(SAMPLE_HASH);
  });

  test('After unlock, keyboard focus moves to the first revealed section heading', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.focusMovesToRevealedSection });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    await page.locator('#access-code-input').fill(SAMPLE_CODE);
    await page.locator('#access-code-unlock-button').click();
    await expect(page.locator('#access-code-gate')).toBeHidden();

    // The first revealed section is the previously-locked private-details.
    const revealedHeading = page.locator('#section-private-details .section-head h2');
    await expect(revealedHeading).toBeFocused();
    // The heading is made programmatically focusable via tabindex="-1" but
    // not added to the tab order.
    await expect(revealedHeading).toHaveAttribute('tabindex', '-1');
  });

  test('Saving an access-coded form before unlock leaves accessCode.unlockedAt absent', async ({ page }, testInfo) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.unlockedAtAbsentBeforeUnlock });

    await openFormWithFallback(page, SAMPLE_SOURCE_PATH);

    // Confirm gate is still up — never unlocked.
    await expect(page.locator('#access-code-gate')).toBeVisible();

    const savedPath = await saveDownloadedForm(page, testInfo);
    const saved = await readSavedForm(savedPath);

    expect(saved).toHaveProperty('accessCode');
    expect(saved.accessCode).not.toHaveProperty('unlockedAt');
  });
});
