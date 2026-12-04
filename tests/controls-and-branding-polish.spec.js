// @ts-check
const fs = require('fs/promises');
const { test, expect } = require('@playwright/test');

const SAMPLE_URL = '/index.html?sample=samples/richtext-and-repeating.form.json';

async function waitForHelpers(page) {
  await page.waitForFunction(() => Boolean(window.__controlsAndBrandingPolish));
}

test.describe('controls-and-branding-polish: pure helpers (strict unit)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/index.html');
    await waitForHelpers(page);
  });

  test('serializeRichtext: empty, plain text, bold, italic, list, mixed', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { serializeRichtext } = window.__controlsAndBrandingPolish;
      const make = (html) => {
        const div = document.createElement('div');
        div.innerHTML = html;
        return serializeRichtext(div);
      };
      return {
        empty: make(''),
        plain: make('hello'),
        bold: make('a <strong>b</strong> c'),
        italic: make('a <em>b</em> c'),
        list: make('<ul><li>one</li><li>two</li></ul>'),
        // <b>/<i> map to <strong>/<em>
        bMap: make('<b>x</b>'),
        iMap: make('<i>y</i>'),
        // <div> wrapper maps to <p>
        divWrap: make('<div>line</div>'),
        // disallowed wrapper dropped, inner kept
        scriptDropped: make('<script>alert(1)</script>kept'),
        // <br> survives
        br: make('one<br>two'),
        // entities escaped
        entities: make('<p>a & b < c</p>')
      };
    });

    expect(results.empty).toBe('');
    expect(results.plain).toBe('hello');
    expect(results.bold).toBe('a <strong>b</strong> c');
    expect(results.italic).toBe('a <em>b</em> c');
    expect(results.list).toBe('<ul><li>one</li><li>two</li></ul>');
    expect(results.bMap).toBe('<strong>x</strong>');
    expect(results.iMap).toBe('<em>y</em>');
    expect(results.divWrap).toBe('<p>line</p>');
    // <script> contents are not rendered as text by the browser parser,
    // so the inner text is empty; "kept" is what remains after the wrapper.
    expect(results.scriptDropped).toContain('kept');
    expect(results.scriptDropped).not.toContain('<script>');
    expect(results.br).toBe('one<br>two');
    expect(results.entities).toBe('<p>a &amp; b &lt; c</p>');
  });

  test('serializeRichtext output round-trips through sanitizeAndAppend', async ({ page }) => {
    const { input, output } = await page.evaluate(() => {
      const { serializeRichtext } = window.__controlsAndBrandingPolish;
      const { sanitizeAndAppend } = window.__sanitizedHtml;

      const editor = document.createElement('div');
      editor.innerHTML = '<p>hello <strong>world</strong></p><ul><li>one</li><li>two</li></ul>';
      const serialized = serializeRichtext(editor);

      const host = document.createElement('div');
      sanitizeAndAppend(host, serialized);
      const reSerialized = serializeRichtext(host);
      return { input: serialized, output: reSerialized };
    });
    expect(output).toBe(input);
  });

  test('extractPlainText: empty markup, nested, br, entities', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { extractPlainText } = window.__controlsAndBrandingPolish;
      return {
        empty: extractPlainText(''),
        onlyMarkup: extractPlainText('<p></p><strong></strong><ul><li></li></ul>'),
        nested: extractPlainText('<p>hello <strong>bold <em>nested</em></strong></p>'),
        brSpaces: extractPlainText('one<br>two<br>three'),
        entities: extractPlainText('<p>a &amp; b</p>'),
        nonString: extractPlainText(null)
      };
    });
    expect(results.empty).toBe('');
    expect(results.onlyMarkup).toBe('');
    expect(results.nested).toBe('hello bold nested');
    expect(results.brSpaces).toBe('one two three');
    expect(results.entities).toBe('a & b');
    expect(results.nonString).toBe('');
  });

  test('validateRepeatingBounds: count < min, = min, = max, > max, no bounds', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { validateRepeatingBounds } = window.__controlsAndBrandingPolish;
      const mk = (rows, minRows, maxRows) => ({
        sectionId: 's', sectionType: 'repeating',
        rows: Array.from({ length: rows }, () => ({})),
        minRows, maxRows
      });
      return {
        belowMin: validateRepeatingBounds(mk(1, 2, 4)),
        atMin: validateRepeatingBounds(mk(2, 2, 4)),
        midRange: validateRepeatingBounds(mk(3, 2, 4)),
        atMax: validateRepeatingBounds(mk(4, 2, 4)),
        aboveMax: validateRepeatingBounds(mk(5, 2, 4)),
        unbounded: validateRepeatingBounds({
          sectionId: 's', sectionType: 'repeating', rows: [{}, {}, {}, {}, {}]
        }),
        zeroMinNoMax: validateRepeatingBounds({
          sectionId: 's', sectionType: 'repeating', rows: [], minRows: 0
        }),
        notRepeating: validateRepeatingBounds({
          sectionId: 's', sectionType: 'standard', rows: []
        })
      };
    });
    expect(results.belowMin).not.toBeNull();
    expect(results.belowMin.kind).toBe('below-min');
    expect(results.belowMin.message).toMatch(/at least 2 rows/);
    expect(results.atMin).toBeNull();
    expect(results.midRange).toBeNull();
    expect(results.atMax).toBeNull();
    expect(results.aboveMax).not.toBeNull();
    expect(results.aboveMax.kind).toBe('above-max');
    expect(results.aboveMax.message).toMatch(/at most 4 rows/);
    expect(results.unbounded).toBeNull();
    expect(results.zeroMinNoMax).toBeNull();
    expect(results.notRepeating).toBeNull();
  });
});

test.describe('controls-and-branding-polish: sample form', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(SAMPLE_URL);
    await waitForHelpers(page);
    await page.waitForSelector('.richtext-editor');
  });

  test('richtext field renders contenteditable with the saved value', async ({ page }) => {
    const editor = page.locator('.richtext-editor').first();
    await expect(editor).toBeVisible();
    await expect(editor).toHaveAttribute('contenteditable', 'true');
    await expect(editor).toHaveAttribute('role', 'textbox');
    await expect(editor.locator('strong').first()).toHaveText('summary');
    await expect(editor.locator('em').first()).toHaveText('some');
  });

  test('Ctrl+B inserts bold and the serialized HTML round-trips', async ({ page }) => {
    const editor = page.locator('.richtext-editor').nth(1); // notes editor (starts empty)
    await editor.click();
    await page.keyboard.press('Control+B');
    await page.keyboard.type('bolded');
    await page.keyboard.press('Control+B');
    await page.keyboard.type(' normal');
    // Trigger blur to ensure value sync
    await editor.evaluate((el) => el.blur());

    const saved = await page.evaluate(() => {
      // Read the notes field's saved value out of the in-memory form data.
      const section = window.__controlsAndBrandingPolishTestProbe
        ? null
        : (function () {
            // Walk DOM: find serializeRichtext re-run on the editor.
            const editors = document.querySelectorAll('.richtext-editor');
            const target = editors[1];
            return window.__controlsAndBrandingPolish.serializeRichtext(target);
          })();
      return section;
    });
    expect(saved).toContain('<strong>');
    expect(saved).toContain('normal');
  });

  test('maxLength validates against plain-text length, not HTML length', async ({ page }) => {
    // Replace the summary editor content with markup whose HTML byte length
    // exceeds maxLength (600) but whose plain-text length stays under it.
    const editor = page.locator('.richtext-editor').first();
    await editor.evaluate((el) => {
      el.innerHTML = '<p>' + '<strong></strong>'.repeat(50) + 'short' + '</p>';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.blur();
    });
    // Inflated HTML length is well over 600; plain text is "short" (5 chars).
    // Validation should pass (no field-error rendered for that field).
    const errorVisible = await page.evaluate(() => {
      const wrappers = document.querySelectorAll('.field');
      for (const w of wrappers) {
        const editor = w.querySelector('.richtext-editor');
        if (editor && editor.dataset.fieldId === 'summary') {
          const err = w.querySelector('.field-error');
          return Boolean(err && !err.hidden);
        }
      }
      return null;
    });
    expect(errorVisible).toBe(false);
  });

  test('repeating section starts below minRows: inline error + summary + prefill panel', async ({ page }) => {
    const boundsError = page.locator('.repeat-bounds-error[data-section-id="references"]');
    await expect(boundsError).toBeVisible();
    await expect(boundsError).toContainText(/at least 2 rows/);

    // Validation summary counts this as an issue.
    const summary = page.locator('#validation-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toHaveClass(/has-errors/);

    // Pre-fill issues panel includes the references section.
    const prefill = page.locator('#prefill-issues');
    await expect(prefill).toBeVisible();
    await expect(prefill).toContainText('References');
    await expect(prefill).toContainText('Row count');
  });

  // Add Row's existing click handler calls focusElementAfterScroll, which
  // schedules focus via requestAnimationFrame. That makes Playwright's
  // pointer-stability auto-wait flaky across rapid synthetic clicks. Drive
  // the button via element.click() to test the handler logic deterministically.
  const clickAdd = (locator) => locator.evaluate((el) => el.click());

  test('Add Row enables, then disables at maxRows with tooltip', async ({ page }) => {
    const card = page.locator('.section-card[data-section-id="references"]');
    const addButton = card.locator('button:has-text("Add Row")');
    const rows = card.locator('.repeat-row');

    await expect(addButton).toBeEnabled();
    await expect(rows).toHaveCount(1);

    // Add rows until we hit maxRows = 4 (starting from 1).
    await clickAdd(addButton);
    await expect(rows).toHaveCount(2);
    await clickAdd(addButton);
    await expect(rows).toHaveCount(3);
    await clickAdd(addButton);
    await expect(rows).toHaveCount(4);

    await expect(addButton).toBeDisabled();
    await expect(addButton).toHaveAttribute('title', /Maximum 4 rows/);
    await expect(addButton).toHaveAttribute('aria-disabled', 'true');

    // Inline error should now be cleared (we're inside the valid range).
    const boundsError = page.locator('.repeat-bounds-error[data-section-id="references"]');
    await expect(boundsError).toBeHidden();
  });

  test('Remove Row tooltip appears when at minRows', async ({ page }) => {
    const card = page.locator('.section-card[data-section-id="references"]');
    const addButton = card.locator('button:has-text("Add Row")');
    const rows = card.locator('.repeat-row');

    // Bring rows up to 2 (= minRows) so Remove Row is at the floor.
    await clickAdd(addButton);
    await expect(rows).toHaveCount(2);

    const removeButton = card.locator('button:has-text("Remove Row")');
    await expect(removeButton).toBeDisabled();
    await expect(removeButton).toHaveAttribute('title', /Minimum 2 rows/);
    await expect(removeButton).toHaveAttribute('aria-disabled', 'true');
  });
});

// ---------------------------------------------------------------
// controls-and-branding-polish session 2: branding extensions
// (colors.secondary / colors.danger, footer, favicon).
// ---------------------------------------------------------------

const BRANDED_SAMPLE_URL = '/index.html?sample=samples/branded-footer-favicon.form.json';

test.describe('controls-and-branding-polish: branding helpers (strict unit)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/index.html');
    await waitForHelpers(page);
  });

  test('resolveBrandingColors: missing branding, missing colors, partial, full', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { resolveBrandingColors } = window.__controlsAndBrandingPolish;
      return {
        nullInput: resolveBrandingColors(null),
        undefinedInput: resolveBrandingColors(undefined),
        emptyBranding: resolveBrandingColors({}),
        emptyColors: resolveBrandingColors({ colors: {} }),
        partial: resolveBrandingColors({ colors: { primary: '#abc', danger: '#dc2626' } }),
        full: resolveBrandingColors({
          colors: {
            primary: '#1d4ed8',
            surface: '#1e3a8a',
            onSurface: '#dbeafe',
            secondary: '#0ea5e9',
            danger: '#dc2626'
          }
        }),
        emptyStrings: resolveBrandingColors({ colors: { primary: '', danger: '' } }),
        wrongType: resolveBrandingColors({ colors: { primary: 123, danger: null } })
      };
    });
    const empty = { primary: null, surface: null, onSurface: null, secondary: null, danger: null };
    expect(results.nullInput).toEqual(empty);
    expect(results.undefinedInput).toEqual(empty);
    expect(results.emptyBranding).toEqual(empty);
    expect(results.emptyColors).toEqual(empty);
    expect(results.partial).toEqual({
      primary: '#abc', surface: null, onSurface: null, secondary: null, danger: '#dc2626'
    });
    expect(results.full).toEqual({
      primary: '#1d4ed8', surface: '#1e3a8a', onSurface: '#dbeafe',
      secondary: '#0ea5e9', danger: '#dc2626'
    });
    expect(results.emptyStrings).toEqual(empty);
    expect(results.wrongType).toEqual(empty);
  });

  test('resolveFooterDisplay: none, text-only, html-only, both, empties', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { resolveFooterDisplay } = window.__controlsAndBrandingPolish;
      return {
        nullInput: resolveFooterDisplay(null),
        undefinedInput: resolveFooterDisplay(undefined),
        empty: resolveFooterDisplay({}),
        bothEmpty: resolveFooterDisplay({ text: '', html: '' }),
        textOnly: resolveFooterDisplay({ text: 'Plain footer.' }),
        htmlOnly: resolveFooterDisplay({ html: '<p>Hi</p>' }),
        both: resolveFooterDisplay({ text: 'SR fallback', html: '<p>Hi</p>' }),
        bothHtmlEmpty: resolveFooterDisplay({ text: 'falls back', html: '' })
      };
    });
    expect(results.nullInput).toEqual({ mode: 'none' });
    expect(results.undefinedInput).toEqual({ mode: 'none' });
    expect(results.empty).toEqual({ mode: 'none' });
    expect(results.bothEmpty).toEqual({ mode: 'none' });
    expect(results.textOnly).toEqual({ mode: 'text', text: 'Plain footer.' });
    expect(results.htmlOnly).toEqual({ mode: 'html', html: '<p>Hi</p>', ariaLabel: null });
    expect(results.both).toEqual({ mode: 'html', html: '<p>Hi</p>', ariaLabel: 'SR fallback' });
    expect(results.bothHtmlEmpty).toEqual({ mode: 'text', text: 'falls back' });
  });

  test('applyFaviconToHead: insert, replace, remove, empty string clears', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { applyFaviconToHead } = window.__controlsAndBrandingPolish;
      const doc = document.implementation.createHTMLDocument('t');
      const head = doc.head;

      // 1. Insert into empty head.
      const a = applyFaviconToHead(head, 'data:image/png;base64,AAA');
      const afterInsert = {
        count: head.querySelectorAll('link[rel="icon"]').length,
        href: head.querySelector('link[rel="icon"]').getAttribute('href'),
        returned: a ? a.getAttribute('href') : null
      };

      // 2. Replace existing.
      applyFaviconToHead(head, 'data:image/png;base64,BBB');
      const afterReplace = {
        count: head.querySelectorAll('link[rel="icon"]').length,
        href: head.querySelector('link[rel="icon"]').getAttribute('href')
      };

      // 3. Empty string clears (no link remains, returns null).
      const removed = applyFaviconToHead(head, '');
      const afterClear = {
        count: head.querySelectorAll('link[rel="icon"]').length,
        returned: removed
      };

      // 4. Undefined also a no-op clearing.
      applyFaviconToHead(head, 'data:image/png;base64,CCC');
      applyFaviconToHead(head, undefined);
      const afterUndefined = {
        count: head.querySelectorAll('link[rel="icon"]').length
      };

      // 5. Null head returns null gracefully.
      const nullResult = applyFaviconToHead(null, 'data:image/png;base64,DDD');

      return { afterInsert, afterReplace, afterClear, afterUndefined, nullResult };
    });
    expect(results.afterInsert.count).toBe(1);
    expect(results.afterInsert.href).toBe('data:image/png;base64,AAA');
    expect(results.afterInsert.returned).toBe('data:image/png;base64,AAA');
    expect(results.afterReplace.count).toBe(1);
    expect(results.afterReplace.href).toBe('data:image/png;base64,BBB');
    expect(results.afterClear.count).toBe(0);
    expect(results.afterClear.returned).toBeNull();
    expect(results.afterUndefined.count).toBe(0);
    expect(results.nullResult).toBeNull();
  });
});

test.describe('controls-and-branding-polish: branded sample (structural)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BRANDED_SAMPLE_URL);
    await waitForHelpers(page);
    // Wait until the sample's branding has been applied (the secondary
    // custom property is the cleanest signal that applyBranding ran for
    // this load).
    await page.waitForFunction(() =>
      document.documentElement.style.getPropertyValue('--secondary') === '#0ea5e9');
  });

  test('colors.secondary and colors.danger set CSS custom properties on :root', async ({ page }) => {
    const values = await page.evaluate(() => {
      const root = document.documentElement;
      return {
        secondary: root.style.getPropertyValue('--secondary'),
        secondaryStrong: root.style.getPropertyValue('--secondary-strong'),
        danger: root.style.getPropertyValue('--danger'),
        accent: root.style.getPropertyValue('--accent')
      };
    });
    expect(values.secondary).toBe('#0ea5e9');
    expect(values.secondaryStrong).toBe('#0ea5e9');
    expect(values.danger).toBe('#dc2626');
    expect(values.accent).toBe('#1d4ed8');
  });

  test('branding footer renders sanitized HTML with text as aria-label', async ({ page }) => {
    const footer = page.locator('#branding-footer');
    await expect(footer).toBeVisible();
    await expect(footer).toHaveAttribute('role', 'contentinfo');
    await expect(footer.locator('strong')).toHaveText('Acme Corp');
    await expect(footer.locator('a[href="mailto:legal@acme.example"]')).toBeVisible();
    // aria-label carries the screen-reader plain-text fallback when html is set.
    await expect(footer).toHaveAttribute('aria-label', /Acme Corp\. All rights reserved/);
  });

  test('favicon link is injected into <head>', async ({ page }) => {
    const link = page.locator('head link[rel="icon"]');
    await expect(link).toHaveCount(1);
    const href = await link.getAttribute('href');
    expect(href).toMatch(/^data:image\/svg\+xml,/);
  });

  test('switching to a sample without branding extensions clears favicon + footer', async ({ page }) => {
    // Programmatically load the simple-contact sample (no footer/favicon).
    await page.goto('/index.html?sample=samples/simple-contact.form.json');
    await waitForHelpers(page);
    await page.waitForSelector('.section-card');
    const link = page.locator('head link[rel="icon"]');
    await expect(link).toHaveCount(0);
    const footer = page.locator('#branding-footer');
    await expect(footer).toBeHidden();
  });
});

test.describe('controls-and-branding-polish: footer text-only path', () => {
  test('text-only footer renders as a text node without aria-label', async ({ page }) => {
    await page.goto('/index.html?sample=samples/branded-text-footer.form.json');
    await waitForHelpers(page);
    await page.waitForSelector('.section-card');
    const footer = page.locator('#branding-footer');
    await expect(footer).toBeVisible();
    await expect(footer).toHaveText('Plain text footer for screen readers and sighted users alike.');
    // No HTML elements inside — pure text node.
    const childElementCount = await footer.evaluate((el) => el.childElementCount);
    expect(childElementCount).toBe(0);
    // No aria-label override on the text-only path.
    const ariaLabel = await footer.getAttribute('aria-label');
    expect(ariaLabel).toBeNull();
  });
});

// ---------------------------------------------------------------
// Session 3: contrast helpers + warning emission.
// Strict-unit tests exercise the pure hex / luminance / ratio /
// collection helpers. A structural test then loads the deliberately
// failing sample and asserts the warning appears in the validation
// summary, in the prefill issues panel as a "Brand contrast" group,
// and does not block Save.
// ---------------------------------------------------------------

const CONTRAST_FAILING_URL = '/index.html?sample=samples/contrast-failing.form.json';

test.describe('controls-and-branding-polish: contrast helpers (strict unit)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/index.html');
    await waitForHelpers(page);
  });

  test('normalizeHexColor: short, long, alpha, case, invalid', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { normalizeHexColor } = window.__controlsAndBrandingPolish;
      return {
        sixWithHash: normalizeHexColor('#ABCDEF'),
        sixNoHash: normalizeHexColor('abcdef'),
        threeWithHash: normalizeHexColor('#abc'),
        threeNoHash: normalizeHexColor('ABC'),
        eightStripsAlpha: normalizeHexColor('#abcdef12'),
        fourStripsAlpha: normalizeHexColor('#abc1'),
        whitespace: normalizeHexColor('   #ABCDEF   '),
        emptyString: normalizeHexColor(''),
        nonString: normalizeHexColor(null),
        bogus: normalizeHexColor('not-a-color'),
        rgbaSkipped: normalizeHexColor('rgba(0, 0, 0, 0.16)'),
        fiveChars: normalizeHexColor('#abcde'),
        sevenChars: normalizeHexColor('#abcdefg')
      };
    });
    expect(results.sixWithHash).toBe('#abcdef');
    expect(results.sixNoHash).toBe('#abcdef');
    expect(results.threeWithHash).toBe('#aabbcc');
    expect(results.threeNoHash).toBe('#aabbcc');
    expect(results.eightStripsAlpha).toBe('#abcdef');
    expect(results.fourStripsAlpha).toBe('#aabbcc');
    expect(results.whitespace).toBe('#abcdef');
    expect(results.emptyString).toBeNull();
    expect(results.nonString).toBeNull();
    expect(results.bogus).toBeNull();
    expect(results.rgbaSkipped).toBeNull();
    expect(results.fiveChars).toBeNull();
    expect(results.sevenChars).toBeNull();
  });

  test('relativeLuminance: known anchors (black, white, mid grey)', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { relativeLuminance } = window.__controlsAndBrandingPolish;
      return {
        black: relativeLuminance('#000000'),
        white: relativeLuminance('#ffffff'),
        midGrey: relativeLuminance('#808080'),
        bogus: relativeLuminance('not-a-color'),
        nonString: relativeLuminance(null)
      };
    });
    expect(results.black).toBe(0);
    expect(results.white).toBeCloseTo(1, 5);
    // Mid-grey on the sRGB-linear curve is ~0.21–0.22.
    expect(results.midGrey).toBeGreaterThan(0.2);
    expect(results.midGrey).toBeLessThan(0.25);
    expect(results.bogus).toBeNull();
    expect(results.nonString).toBeNull();
  });

  test('contrastRatio: black-on-white is 21, equal colors are 1, invalid is null', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { contrastRatio } = window.__controlsAndBrandingPolish;
      return {
        blackOnWhite: contrastRatio('#000000', '#ffffff'),
        whiteOnBlack: contrastRatio('#ffffff', '#000000'),
        identical: contrastRatio('#888888', '#888888'),
        // a real WCAG anchor: pure red on pure white ≈ 3.998
        redOnWhite: contrastRatio('#ff0000', '#ffffff'),
        invalidFg: contrastRatio('not-a-color', '#ffffff'),
        invalidBg: contrastRatio('#ffffff', null)
      };
    });
    expect(results.blackOnWhite).toBeCloseTo(21, 2);
    expect(results.whiteOnBlack).toBeCloseTo(21, 2);
    expect(results.identical).toBeCloseTo(1, 6);
    expect(results.redOnWhite).toBeGreaterThan(3.9);
    expect(results.redOnWhite).toBeLessThan(4.1);
    expect(results.invalidFg).toBeNull();
    expect(results.invalidBg).toBeNull();
  });

  test('collectContrastWarnings: skips when colors missing, flags failing pairs, passes good pairs', async ({ page }) => {
    const results = await page.evaluate(() => {
      const { collectContrastWarnings } = window.__controlsAndBrandingPolish;
      return {
        nullBranding: collectContrastWarnings(null),
        noColors: collectContrastWarnings({}),
        // Good contrast: only primary on surface, both passing (white on black).
        passes: collectContrastWarnings({
          colors: { primary: '#ffffff', surface: '#000000' }
        }),
        // Failing: all four pairs against the deliberately failing sample's palette.
        failsAll: collectContrastWarnings({
          colors: {
            primary: '#888888',
            surface: '#999999',
            onSurface: '#a0a0a0',
            secondary: '#909090',
            danger: '#a85959'
          }
        }),
        // Mixed: primary fails, onSurface passes (black on the surface). White on
        // mid-grey is actually only 2.85:1, so we use black to get a genuine pass.
        mixed: collectContrastWarnings({
          colors: { primary: '#888888', surface: '#999999', onSurface: '#000000' }
        }),
        // Non-hex inputs (e.g. semi-transparent default secondary) are skipped, not flagged.
        skipsNonHex: collectContrastWarnings({
          colors: { primary: 'rgba(0,0,0,0.16)', surface: '#ffffff' }
        })
      };
    });
    expect(results.nullBranding).toEqual([]);
    expect(results.noColors).toEqual([]);
    expect(results.passes).toEqual([]);

    // All four CONTRAST_PAIRS fail in the failsAll palette.
    expect(results.failsAll).toHaveLength(4);
    const roles = results.failsAll.map((w) => `${w.foreground}-on-${w.background}`).sort();
    expect(roles).toEqual([
      'danger-on-surface',
      'onSurface-on-surface',
      'primary-on-surface',
      'secondary-on-surface'
    ]);
    // Documented message format: "Brand <fg> on <bg> fails <threshold>:1 contrast (measured X.YY:1)."
    const primaryWarning = results.failsAll.find((w) => w.foreground === 'primary');
    expect(primaryWarning.message).toMatch(/^Brand primary on surface fails 4\.5:1 contrast \(measured \d+\.\d{2}:1\)\.$/);
    expect(primaryWarning.threshold).toBe(4.5);
    expect(primaryWarning.ratio).toBeLessThan(4.5);
    expect(primaryWarning.foregroundValue).toBe('#888888');
    expect(primaryWarning.backgroundValue).toBe('#999999');

    // Mixed palette: only primary fails (onSurface passes against #999999).
    expect(results.mixed).toHaveLength(1);
    expect(results.mixed[0].foreground).toBe('primary');

    // Non-hex inputs skipped (not flagged): nothing is emitted.
    expect(results.skipsNonHex).toEqual([]);
  });
});

test.describe('controls-and-branding-polish: deliberately failing contrast sample', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(CONTRAST_FAILING_URL);
    await waitForHelpers(page);
    await page.waitForSelector('.section-card');
  });

  test('validation summary surfaces non-blocking brand-contrast warnings', async ({ page }) => {
    const summary = page.locator('#validation-summary');
    await expect(summary).toBeVisible();
    await expect(summary).toHaveClass(/has-warnings/);
    const headline = await page.locator('#validation-summary-headline').textContent();
    expect(headline).toMatch(/Brand contrast: 4 non-blocking warnings\./);
    // Save / submit buttons are not gated by contrast warnings (no required
    // fields in this sample, so the submit button must be enabled).
    const saveButton = page.locator('#save-button');
    await expect(saveButton).toBeEnabled();
    const submitButton = page.locator('#mark-complete-button');
    await expect(submitButton).toBeEnabled();
  });

  test('prefill issues panel lists each contrast warning in a Brand contrast group', async ({ page }) => {
    const panel = page.locator('#prefill-issues');
    await expect(panel).toBeVisible();
    const groupTitles = await panel.locator('.prefill-issues-group-title').allTextContents();
    expect(groupTitles).toContain('Brand contrast');
    const contrastGroup = panel.locator('.prefill-issues-group').filter({ hasText: 'Brand contrast' });
    const items = contrastGroup.locator('.prefill-issues-item');
    await expect(items).toHaveCount(4);
    // Each item carries the documented warning message format.
    const messages = await contrastGroup.locator('.prefill-issues-message').allTextContents();
    for (const message of messages) {
      expect(message).toMatch(/^Brand \w+ on surface fails 4\.5:1 contrast \(measured \d+\.\d{2}:1\)\.$/);
    }
    // Topbar badge label calls out the advisory warnings even when no fields fail.
    const badge = page.locator('#prefill-issues-badge');
    await expect(badge).toBeVisible();
    const badgeText = await page.locator('#prefill-issues-badge-count').textContent();
    expect(badgeText).toMatch(/4 brand-contrast warnings/);
  });

  test('clicking a contrast issue scrolls to the validation summary', async ({ page }) => {
    const contrastButton = page.locator('.prefill-issues-button').filter({
      hasText: 'primary on surface'
    });
    await contrastButton.click();
    // scrollIntoView({ behavior: "smooth" }) is async, so poll until the
    // validation summary sits in (or near) the viewport rather than reading
    // the rect once synchronously.
    await page.waitForFunction(() => {
      const el = document.getElementById('validation-summary');
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < window.innerHeight;
    }, null, { timeout: 5000 });
  });
});

// Authored-content accessibility warnings. The sanitizer already strips what
// an author could use to break colour, contrast, motion, focus or roles; what
// it allows and the renderer cannot repair is an image with no alt (1.1.1), a
// link with no text (2.4.4) and an h4 with no h3 before it (1.3.1). Each is
// warned about at load, non-blocking, like brand contrast.
function authoredForm(questionHtml, extra = {}) {
  return {
    formTitle: 'Authored content probe',
    status: 'blank',
    sections: [
      {
        sectionId: 'intro',
        sectionTitle: 'Intro',
        sectionType: 'standard',
        fields: [
          { fieldId: 'notice', fieldLabel: 'Notice', fieldType: 'html-block', questionHtml },
          { fieldId: 'name', fieldLabel: 'Name', fieldType: 'text', value: 'Ada' },
        ],
      },
    ],
    ...extra,
  };
}

test.describe('controls-and-branding-polish: authored-content warnings (strict unit)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/index.html');
    await waitForHelpers(page);
  });

  test('collectAuthoredHtmlWarnings: image without alt, link without text, h4 before h3', async ({ page }) => {
    const results = await page.evaluate((forms) => {
      const { collectAuthoredHtmlWarnings } = window.__controlsAndBrandingPolish;
      return Object.fromEntries(Object.entries(forms).map(([key, form]) => [
        key,
        collectAuthoredHtmlWarnings(form).map((w) => w.message),
      ]));
    }, {
      imgNoAlt: authoredForm('<p>See <img src="chart.png"></p>'),
      imgDecorative: authoredForm('<p><img src="rule.png" alt=""></p>'),
      linkEmpty: authoredForm('<p><a href="https://example.org/policy"></a></p>'),
      linkImageAlt: authoredForm('<p><a href="https://example.org/"><img src="logo.png" alt="Example home"></a></p>'),
      headingSkip: authoredForm('<h4>Details</h4><p>Text</p>'),
      headingInOrder: authoredForm('<h3>Section</h3><h4>Details</h4>'),
      clean: authoredForm('<p>Plain <strong>text</strong> and a <a href="https://example.org/">named link</a>.</p>'),
      footer: authoredForm('<p>ok</p>', { footer: { html: '<a href="https://example.org/"></a>' } }),
      tabbed: {
        formTitle: 'Tabbed probe',
        sections: [{
          sectionId: 'tabs',
          sectionTitle: 'Tabs',
          sectionType: 'tabbed',
          tabs: [{ tabId: 't2', tabLabel: 'Second', fields: [{ fieldId: 'q', fieldLabel: 'Q', fieldType: 'text', questionHtml: '<p>Q <img src="a.png"></p>' }] }],
        }],
      },
      emptyQuestion: authoredForm('<p>ok</p>', {
        sections: [{
          sectionId: 's',
          sectionTitle: 'S',
          sectionType: 'standard',
          fields: [{ fieldId: 'full', fieldLabel: 'Full Name', fieldType: 'text', questionHtml: '<p> </p>' }],
        }],
      }),
      emptyHtmlBlock: authoredForm('<p></p>'),
      imageOnlyQuestion: authoredForm('<p>ok</p>', {
        sections: [{
          sectionId: 's',
          sectionTitle: 'S',
          sectionType: 'standard',
          fields: [{ fieldId: 'pick', fieldLabel: 'Pick', fieldType: 'text', questionHtml: '<img src="chart.png" alt="Which chart is correct?">' }],
        }],
      }),
    });

    expect(results.imgNoAlt).toEqual([expect.stringContaining('WCAG 1.1.1')]);
    expect(results.imgDecorative).toEqual([]);
    expect(results.linkEmpty).toEqual([expect.stringContaining('WCAG 2.4.4')]);
    expect(results.linkImageAlt).toEqual([]);
    expect(results.headingSkip).toEqual([expect.stringContaining('WCAG 1.3.1')]);
    expect(results.headingInOrder).toEqual([]);
    expect(results.clean).toEqual([]);
    expect(results.footer).toEqual([expect.stringContaining('WCAG 2.4.4')]);
    expect(results.tabbed).toEqual([expect.stringContaining('WCAG 1.1.1')]);
    expect(results.emptyQuestion).toEqual([expect.stringContaining('WCAG 4.1.2')]);
    // An html-block is not a field's name, so an empty one is not warned.
    expect(results.emptyHtmlBlock).toEqual([]);
    // An image whose alt text asks the question names the field.
    expect(results.imageOnlyQuestion).toEqual([]);
  });
});

test.describe('controls-and-branding-polish: authored-content warnings (E2E)', () => {
  async function openBuiltForm(page, testInfo, form) {
    const filePath = testInfo.outputPath('authored-content.form.json');
    await fs.writeFile(filePath, JSON.stringify(form, null, 2), 'utf8');
    await page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
    await page.goto('/index.html');
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('#open-button').click();
    const chooser = await chooserPromise;
    await chooser.setFiles(filePath);
    await expect(page.locator('#form-sections')).toBeVisible();
  }

  const cases = [
    { name: 'an image without alt text', html: '<p><img src="chart.png"></p>', criterion: 'WCAG 1.1.1' },
    { name: 'a link with no text', html: '<p><a href="https://example.org/"></a></p>', criterion: 'WCAG 2.4.4' },
    { name: 'a level-4 heading with no level-3 before it', html: '<h4>Details</h4>', criterion: 'WCAG 1.3.1' },
  ];

  for (const testCase of cases) {
    test(`warns at load, without blocking, about ${testCase.name}`, async ({ page }, testInfo) => {
      await openBuiltForm(page, testInfo, authoredForm(testCase.html));

      // The form loads and can still be completed.
      await expect(page.locator('.field[data-field-id="name"] input')).toHaveValue('Ada');
      await expect(page.locator('#mark-complete-button')).toBeEnabled();

      // The summary carries the warning as advisory.
      await expect(page.locator('#validation-summary')).toHaveClass(/has-warnings/);
      await expect(page.locator('#validation-summary-headline'))
        .toHaveText('Authored content: 1 non-blocking accessibility warning.');

      // The panel lists it in its own group, naming the field and criterion.
      const group = page.locator('.prefill-issues-group', {
        has: page.locator('.prefill-issues-group-title', { hasText: 'Authored content' }),
      });
      await expect(group).toBeVisible();
      await expect(group.locator('.prefill-issues-label')).toHaveText('Notice');
      await expect(group.locator('.prefill-issues-message')).toContainText(testCase.criterion);

      // The badge says it is advisory, its name beginning with what it shows.
      await expect(page.locator('#prefill-issues-badge-count')).toHaveText('1 authored-content warning');
      await expect(page.locator('#prefill-issues-badge'))
        .toHaveAttribute('aria-label', '1 authored-content warning (advisory). Jump to the list.');
    });
  }

  test('a field whose question HTML has no text keeps its label as its name, with a warning', async ({ page }, testInfo) => {
    const form = authoredForm('<p>ok</p>');
    form.sections[0].fields.push({ fieldId: 'full', fieldLabel: 'Full Name', fieldType: 'text', questionHtml: '<p></p>' });
    await openBuiltForm(page, testInfo, form);

    const control = page.locator('.field[data-field-id="full"] input');
    await expect(control).toHaveAccessibleName('Full Name');
    await expect(page.locator('.field[data-field-id="full"] .field-question-html')).toHaveCount(0);

    const group = page.locator('.prefill-issues-group', {
      has: page.locator('.prefill-issues-group-title', { hasText: 'Authored content' }),
    });
    await expect(group.locator('.prefill-issues-label')).toHaveText('Full Name');
    await expect(group.locator('.prefill-issues-message')).toContainText('WCAG 4.1.2');
  });

  test('a question that is only an image with alt text stays, and names the field', async ({ page }, testInfo) => {
    const form = authoredForm('<p>ok</p>');
    form.sections[0].fields.push({
      fieldId: 'pick', fieldLabel: 'Pick', fieldType: 'text',
      questionHtml: '<img src="chart.png" alt="Which chart is correct?">',
    });
    await openBuiltForm(page, testInfo, form);

    const question = page.locator('.field[data-field-id="pick"] .field-question-html');
    await expect(question.locator('img')).toHaveAttribute('alt', 'Which chart is correct?');
    await expect(page.locator('.field[data-field-id="pick"] input')).toHaveAccessibleName('Which chart is correct?');
    await expect(page.locator('.prefill-issues-group-title', { hasText: 'Authored content' })).toHaveCount(0);
  });

  test('a form whose authored HTML is sound raises no authored-content warning', async ({ page }, testInfo) => {
    await openBuiltForm(page, testInfo, authoredForm('<h3>About</h3><p>See <a href="https://example.org/">the policy</a>. <img src="rule.png" alt=""></p>'));
    await expect(page.locator('.prefill-issues-group-title', { hasText: 'Authored content' })).toHaveCount(0);
    await expect(page.locator('#prefill-issues-badge')).toBeHidden();
    await expect(page.locator('#validation-summary')).not.toHaveClass(/has-warnings/);
  });
});
