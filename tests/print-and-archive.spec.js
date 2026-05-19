// @ts-check
const { test, expect } = require('@playwright/test');

const consoleErrorsByPage = new WeakMap();

const TEST_IDS = {
  keyOrder: 'print-and-archive:deterministic-key-order',
  nestedKeyOrder: 'print-and-archive:deterministic-nested-key-order',
  arrayOrder: 'print-and-archive:array-order-preserved',
  nfcNormalization: 'print-and-archive:string-nfc-normalization',
  undefinedObjectValue: 'print-and-archive:undefined-object-value-dropped',
  undefinedArrayElement: 'print-and-archive:undefined-array-element-becomes-null',
  primitivesAndEmpty: 'print-and-archive:primitives-and-empty',
  rejectsTopLevelUndefined: 'print-and-archive:rejects-top-level-undefined',
  rejectsNonFiniteNumber: 'print-and-archive:rejects-non-finite-number',
  checksumFormat: 'print-and-archive:checksum-format',
  checksumDeterminism: 'print-and-archive:checksum-determinism',
  checksumUniqueness: 'print-and-archive:checksum-uniqueness',
  checksumKnownFixtures: 'print-and-archive:checksum-known-fixtures',
};

test.describe('Print & Archive — deterministicStringify + computeStateChecksum', () => {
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
    await page.waitForFunction(() => Boolean(window.__printAndArchive));
  });

  test.afterEach(async ({ page }) => {
    const consoleErrors = consoleErrorsByPage.get(page) || [];
    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('deterministicStringify sorts top-level object keys', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.keyOrder });

    const fromB = await page.evaluate(() =>
      window.__printAndArchive.deterministicStringify({ b: 1, a: 2 })
    );
    const fromA = await page.evaluate(() =>
      window.__printAndArchive.deterministicStringify({ a: 2, b: 1 })
    );

    expect(fromB).toBe('{"a":2,"b":1}');
    expect(fromA).toBe(fromB);
  });

  test('deterministicStringify sorts nested object keys recursively', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.nestedKeyOrder });

    const result = await page.evaluate(() =>
      window.__printAndArchive.deterministicStringify({
        c: { z: 1, a: { y: 2, x: 3 } },
        a: 0
      })
    );

    expect(result).toBe('{"a":0,"c":{"a":{"x":3,"y":2},"z":1}}');
  });

  test('deterministicStringify preserves array element order', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.arrayOrder });

    const result = await page.evaluate(() =>
      window.__printAndArchive.deterministicStringify([3, 1, 2, { b: 1, a: 2 }])
    );

    expect(result).toBe('[3,1,2,{"a":2,"b":1}]');
  });

  test('deterministicStringify NFC-normalizes composed and decomposed strings', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.nfcNormalization });

    const result = await page.evaluate(() => {
      const composed = 'café';
      const decomposed = 'café';
      return {
        composedLen: composed.length,
        decomposedLen: decomposed.length,
        composed: window.__printAndArchive.deterministicStringify(composed),
        decomposed: window.__printAndArchive.deterministicStringify(decomposed),
        composedKey: window.__printAndArchive.deterministicStringify({ ['café']: 1 }),
        decomposedKey: window.__printAndArchive.deterministicStringify({ ['café']: 1 })
      };
    });

    // Sanity guard: if a future edit accidentally normalizes both literals to
    // the same byte sequence, this test would trivially pass. The composed
    // form is 4 code points ('c','a','f','é') and the decomposed form is 5
    // ('c','a','f','e','́').
    expect(result.composedLen).toBe(4);
    expect(result.decomposedLen).toBe(5);
    expect(result.composed).toBe(result.decomposed);
    expect(result.composedKey).toBe(result.decomposedKey);
  });

  test('deterministicStringify drops undefined object values (matches JSON.stringify)', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.undefinedObjectValue });

    const result = await page.evaluate(() =>
      window.__printAndArchive.deterministicStringify({ a: 1, b: undefined, c: 3 })
    );

    expect(result).toBe('{"a":1,"c":3}');
  });

  test('deterministicStringify converts undefined array elements to null (matches JSON.stringify)', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.undefinedArrayElement });

    const result = await page.evaluate(() =>
      window.__printAndArchive.deterministicStringify([1, undefined, 3])
    );

    expect(result).toBe('[1,null,3]');
  });

  test('deterministicStringify handles primitives and empty structures', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.primitivesAndEmpty });

    const result = await page.evaluate(() => ({
      booleanTrue: window.__printAndArchive.deterministicStringify(true),
      booleanFalse: window.__printAndArchive.deterministicStringify(false),
      nullValue: window.__printAndArchive.deterministicStringify(null),
      number: window.__printAndArchive.deterministicStringify(12.5),
      zero: window.__printAndArchive.deterministicStringify(0),
      negativeZero: window.__printAndArchive.deterministicStringify(-0),
      emptyObject: window.__printAndArchive.deterministicStringify({}),
      emptyArray: window.__printAndArchive.deterministicStringify([])
    }));

    expect(result.booleanTrue).toBe('true');
    expect(result.booleanFalse).toBe('false');
    expect(result.nullValue).toBe('null');
    expect(result.number).toBe('12.5');
    expect(result.zero).toBe('0');
    expect(result.negativeZero).toBe('0');
    expect(result.emptyObject).toBe('{}');
    expect(result.emptyArray).toBe('[]');
  });

  test('deterministicStringify rejects top-level undefined with TypeError', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.rejectsTopLevelUndefined });

    const result = await page.evaluate(() => {
      try {
        window.__printAndArchive.deterministicStringify(undefined);
        return { threw: false };
      } catch (error) {
        return { threw: true, name: error && error.name, message: error && error.message };
      }
    });

    expect(result.threw).toBe(true);
    expect(result.name).toBe('TypeError');
  });

  test('deterministicStringify rejects Infinity and NaN with TypeError', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.rejectsNonFiniteNumber });

    const result = await page.evaluate(() => {
      const attempt = (value) => {
        try {
          window.__printAndArchive.deterministicStringify(value);
          return { threw: false };
        } catch (error) {
          return { threw: true, name: error && error.name };
        }
      };
      return {
        infinity: attempt(Infinity),
        negativeInfinity: attempt(-Infinity),
        nan: attempt(NaN),
        nestedNan: attempt({ a: NaN })
      };
    });

    expect(result.infinity).toEqual({ threw: true, name: 'TypeError' });
    expect(result.negativeInfinity).toEqual({ threw: true, name: 'TypeError' });
    expect(result.nan).toEqual({ threw: true, name: 'TypeError' });
    expect(result.nestedNan).toEqual({ threw: true, name: 'TypeError' });
  });

  test('computeStateChecksum returns a 64-character lowercase hex string', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.checksumFormat });

    const checksum = await page.evaluate(() =>
      window.__printAndArchive.computeStateChecksum({ data: 'test' })
    );

    expect(checksum).toMatch(/^[a-f0-9]{64}$/);
  });

  test('computeStateChecksum is independent of object insertion order', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.checksumDeterminism });

    const result = await page.evaluate(async () => {
      const first = await window.__printAndArchive.computeStateChecksum({ b: 'world', a: 'hello' });
      const second = await window.__printAndArchive.computeStateChecksum({ a: 'hello', b: 'world' });
      const nestedFirst = await window.__printAndArchive.computeStateChecksum({ x: { b: 2, a: 1 }, y: 0 });
      const nestedSecond = await window.__printAndArchive.computeStateChecksum({ y: 0, x: { a: 1, b: 2 } });
      return { first, second, nestedFirst, nestedSecond };
    });

    expect(result.first).toBe(result.second);
    expect(result.nestedFirst).toBe(result.nestedSecond);
  });

  test('computeStateChecksum produces different checksums for different inputs', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.checksumUniqueness });

    const result = await page.evaluate(async () => ({
      one: await window.__printAndArchive.computeStateChecksum({ a: 1 }),
      two: await window.__printAndArchive.computeStateChecksum({ a: 2 }),
      arrayOrderA: await window.__printAndArchive.computeStateChecksum([1, 2]),
      arrayOrderB: await window.__printAndArchive.computeStateChecksum([2, 1])
    }));

    expect(result.one).not.toBe(result.two);
    expect(result.arrayOrderA).not.toBe(result.arrayOrderB);
  });

  test('computeStateChecksum matches known SHA-256 fixtures', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: TEST_IDS.checksumKnownFixtures });

    const result = await page.evaluate(async () => ({
      emptyObject: await window.__printAndArchive.computeStateChecksum({}),
      simple: await window.__printAndArchive.computeStateChecksum({ b: 2, a: 1 })
    }));

    // sha256('{}')
    expect(result.emptyObject).toBe(
      '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a'
    );
    // sha256('{"a":1,"b":2}') after key sort + compact separators
    expect(result.simple).toBe(
      '43258cff783fe7036d8a43033f830adfc60ec037382473548ac742b888292777'
    );
  });
});

const STRUCTURAL_IDS = {
  buttonStartsDisabled: 'print-and-archive:print-button-starts-disabled',
  buttonEnabledOnLoad: 'print-and-archive:print-button-enabled-after-load',
  footerMarkupPresent: 'print-and-archive:footer-markup-present',
  footerHiddenOnScreen: 'print-and-archive:footer-hidden-on-screen',
  footerPopulatedOnLoad: 'print-and-archive:footer-populated-on-load',
  footerVisibleInPrintEmulation: 'print-and-archive:footer-visible-in-print-emulation',
  buttonKeyboardOperable: 'print-and-archive:print-button-keyboard-operable',
  printDoesNotMutateState: 'print-and-archive:print-does-not-mutate-state',
  submittedByHiddenWhenEmpty: 'print-and-archive:submitted-by-hidden-when-empty',
  submittedByShownWhenSet: 'print-and-archive:submitted-by-shown-when-set'
};

test.describe('Print & Archive — print button + rendered footer structural assertions', () => {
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

  test('print button starts disabled when no form is loaded', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.buttonStartsDisabled });

    await page.goto('/index.html');

    await expect(page.locator('#print-button')).toBeVisible();
    await expect(page.locator('#print-button')).toBeDisabled();
  });

  test('print button is enabled after a form loads', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.buttonEnabledOnLoad });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');

    await expect(page.locator('#print-button')).toBeEnabled();
    await expect(page.locator('#print-button')).toHaveText(/Print\s*\/\s*Save as PDF/);
  });

  test('rendered footer markup exists with all provenance slots', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.footerMarkupPresent });

    await page.goto('/index.html');

    await expect(page.locator('#print-footer')).toHaveCount(1);
    await expect(page.locator('#print-footer-title')).toHaveCount(1);
    await expect(page.locator('#print-footer-checksum')).toHaveCount(1);
    await expect(page.locator('#print-footer-timestamp')).toHaveCount(1);
  });

  test('rendered footer is hidden when screen media is active', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.footerHiddenOnScreen });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');
    await page.emulateMedia({ media: 'screen' });

    await expect(page.locator('#print-footer')).toBeHidden();
  });

  test('rendered footer is populated after a sample form loads', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.footerPopulatedOnLoad });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');

    const titleLocator = page.locator('#print-footer-title');
    const checksumLocator = page.locator('#print-footer-checksum');
    const timestampLocator = page.locator('#print-footer-timestamp');

    await expect(checksumLocator).toHaveText(/^[a-f0-9]{64}$/, { timeout: 5000 });
    await expect(titleLocator).not.toHaveText('—');
    await expect(timestampLocator).toHaveText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC$/);
    await expect(timestampLocator).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/);
  });

  test('rendered footer becomes visible under print-media emulation', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.footerVisibleInPrintEmulation });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');

    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#print-footer')).toBeVisible();

    const displayValue = await page.locator('#print-footer').evaluate(
      (el) => getComputedStyle(el).display
    );
    expect(displayValue).toBe('block');
  });

  test('print button is keyboard-operable (focus + Enter triggers window.print)', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.buttonKeyboardOperable });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');
    await expect(page.locator('#print-button')).toBeEnabled();

    await page.evaluate(() => {
      window.__printAndArchiveCalls = 0;
      const original = window.print;
      window.print = function () {
        window.__printAndArchiveCalls = (window.__printAndArchiveCalls || 0) + 1;
        return original ? original.call(this) : undefined;
      };
    });

    await page.locator('#print-button').focus();
    await page.keyboard.press('Enter');

    await expect.poll(
      async () => page.evaluate(() => window.__printAndArchiveCalls || 0),
      { timeout: 5000 }
    ).toBeGreaterThanOrEqual(1);
  });

  test('footer submitted-by slot carries the hidden attribute when the form has no submitted-by name', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.submittedByHiddenWhenEmpty });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');
    await expect(page.locator('#print-footer-checksum')).toHaveText(/^[a-f0-9]{64}$/);

    const hiddenAttr = await page.locator('#print-footer-submitted-by-group').getAttribute('hidden');
    expect(hiddenAttr).not.toBeNull();
    await expect(page.locator('#print-footer-submitted-by')).toHaveText('');
  });

  test('footer submitted-by slot renders the name after the user fills Submitted By and refreshes the footer', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.submittedByShownWhenSet });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');
    await expect(page.locator('#print-footer-checksum')).toHaveText(/^[a-f0-9]{64}$/);

    await page.locator('#submitted-by-input').fill('Casey Archivist');

    // Drive the footer refresh deterministically: the print button click path
    // is the documented "fresh footer" trigger.
    await page.evaluate(() => { window.print = () => undefined; });
    await page.locator('#print-button').click();

    await expect.poll(
      async () => page.locator('#print-footer-submitted-by-group').getAttribute('hidden'),
      { timeout: 5000 }
    ).toBeNull();
    await expect(page.locator('#print-footer-submitted-by')).toHaveText('Casey Archivist');
  });

  test('clicking print button does not mutate form state', async ({ page }) => {
    test.info().annotations.push({ type: 'test-id', description: STRUCTURAL_IDS.printDoesNotMutateState });

    await page.goto('/index.html?sample=samples/simple-contact.form.json');
    await expect(page.locator('#print-button')).toBeEnabled();
    await expect(page.locator('#print-footer-checksum')).toHaveText(/^[a-f0-9]{64}$/);

    const checksumBefore = await page.locator('#print-footer-checksum').textContent();

    await page.evaluate(() => {
      window.print = () => undefined;
    });
    await page.locator('#print-button').click();

    // After print, the checksum should still equal the pre-click value: the
    // print action must not write anything back into the in-memory form state.
    await expect(page.locator('#print-footer-checksum')).toHaveText(/^[a-f0-9]{64}$/);
    const checksumAfter = await page.locator('#print-footer-checksum').textContent();
    expect(checksumAfter).toBe(checksumBefore);
  });
});

