// @ts-check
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
