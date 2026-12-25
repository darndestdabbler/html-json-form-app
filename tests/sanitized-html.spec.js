// @ts-check
const path = require('path');
const { test, expect } = require('@playwright/test');

const BENIGN_SAMPLE_PATH = path.resolve(
  __dirname, '..', 'renderer', 'samples', 'ai-question-html.form.json'
);
const MALICIOUS_SAMPLE_PATH = path.resolve(
  __dirname, '..', 'renderer', 'samples', 'xss-regression.form.json'
);

async function openFormWithFallback(page, filePath) {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#open-button').click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

test.describe('sanitized-html: SANITIZER_ALLOWED + sanitizeAndAppend', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
    await page.goto('/index.html');
    await page.waitForFunction(() => Boolean(window.__sanitizedHtml));
    await page.evaluate(() => {
      window.__sanitizedHtml.setDevLogEnabled(false);
      window.__sanitizedHtml.clearRemovalLog();
      let sandbox = document.getElementById('sanitizer-sandbox');
      if (sandbox) sandbox.remove();
      sandbox = document.createElement('div');
      sandbox.id = 'sanitizer-sandbox';
      document.body.appendChild(sandbox);
    });
  });

  async function sanitizeInto(page, html) {
    return page.evaluate((dirty) => {
      const sandbox = document.getElementById('sanitizer-sandbox');
      sandbox.innerHTML = '';
      window.__sanitizedHtml.clearRemovalLog();
      window.__sanitizedHtml.sanitizeAndAppend(sandbox, dirty);
      // Return serializable summary by flattening the per-call removal log.
      return window.__sanitizedHtml.sanitizerRemovalLog.flatMap((entry) => entry.removed);
    }, html);
  }

  test('every tag in SANITIZER_ALLOWED.tags survives sanitization', async ({ page }) => {
    const survivors = await page.evaluate(() => {
      const allowed = window.__sanitizedHtml.SANITIZER_ALLOWED.tags;
      const sandbox = document.getElementById('sanitizer-sandbox');
      const tableChildren = new Set(['thead', 'tbody', 'tr', 'th', 'td']);
      const results = {};
      for (const tag of allowed) {
        sandbox.innerHTML = '';
        let html;
        if (tag === 'br' || tag === 'hr') {
          html = `<${tag}>`;
        } else if (tag === 'img') {
          html = '<img src="example.png" alt="x">';
        } else if (tag === 'a') {
          html = '<a href="https://example.com/">link</a>';
        } else if (tableChildren.has(tag)) {
          // Need a table context for the parser to keep these elements.
          const wrappers = {
            thead: '<table><thead>__INNER__</thead></table>',
            tbody: '<table><tbody>__INNER__</tbody></table>',
            tr: '<table><tbody><tr>__INNER__</tr></tbody></table>',
            th: '<table><thead><tr><th>cell</th></tr></thead></table>',
            td: '<table><tbody><tr><td>cell</td></tr></tbody></table>'
          };
          if (tag === 'thead') html = wrappers.thead.replace('__INNER__', '<tr><th>h</th></tr>');
          else if (tag === 'tbody') html = wrappers.tbody.replace('__INNER__', '<tr><td>d</td></tr>');
          else if (tag === 'tr') html = wrappers.tr.replace('__INNER__', '<td>d</td>');
          else if (tag === 'th') html = wrappers.th;
          else html = wrappers.td;
        } else {
          html = `<${tag}>x</${tag}>`;
        }
        window.__sanitizedHtml.sanitizeAndAppend(sandbox, html);
        results[tag] = Boolean(sandbox.querySelector(tag));
      }
      return results;
    });
    for (const [tag, present] of Object.entries(survivors)) {
      expect(present, `tag <${tag}> should survive sanitization`).toBe(true);
    }
  });

  test('disallowed tags are stripped while surrounding text is preserved', async ({ page }) => {
    const disallowed = ['script', 'iframe', 'object', 'embed', 'style', 'form', 'input', 'button'];
    for (const tag of disallowed) {
      await sanitizeInto(page, `<p>before</p><${tag}>x</${tag}><p>after</p>`);
      const sandbox = page.locator('#sanitizer-sandbox');
      await expect(sandbox.locator(tag), `<${tag}> should not appear in DOM`).toHaveCount(0);
      await expect(sandbox.locator('p'), 'surrounding <p> elements survive').toHaveCount(2);
    }
  });

  test('every style attribute is stripped, even on allowed tags', async ({ page }) => {
    for (const tag of ['p', 'span', 'div', 'table']) {
      await sanitizeInto(page, `<${tag} style="color: red; font-size: 24px;">x</${tag}>`);
      const el = page.locator(`#sanitizer-sandbox ${tag}`).first();
      await expect(el, `<${tag}> survives`).toHaveCount(1);
      await expect(el, `<${tag} style> stripped`).not.toHaveAttribute('style', /./);
    }
  });

  test('javascript: URIs in href are blocked but surrounding text is preserved', async ({ page }) => {
    await sanitizeInto(page, '<a href="javascript:alert(1)">click</a>');
    const link = page.locator('#sanitizer-sandbox a');
    await expect(link).toHaveText('click');
    await expect(link).not.toHaveAttribute('href', /./);
  });

  test('event-handler attributes are stripped on both inline and self-closing tags', async ({ page }) => {
    await sanitizeInto(page, '<p onclick="alert(1)">click me</p>');
    await expect(page.locator('#sanitizer-sandbox p')).not.toHaveAttribute('onclick', /./);

    await sanitizeInto(page, '<img src="img.png" alt="x" onerror="alert(1)">');
    const img = page.locator('#sanitizer-sandbox img');
    await expect(img).toHaveAttribute('src', 'img.png');
    await expect(img).not.toHaveAttribute('onerror', /./);
  });

  test('supported call-outs (<mark>, <del>, <ins>, class="important", class="muted") survive unchanged', async ({ page }) => {
    const html = '<p><mark>due soon</mark> Changed: <del>30 days</del> <ins>45 days</ins></p>'
      + '<p><span class="important">Read this.</span></p><p class="muted">Updated each January.</p>';
    const removed = await sanitizeInto(page, html);
    // DOMPurify logs its own <body> wrapper when returning a DOM fragment.
    expect(removed.filter((r) => !(r.kind === 'element' && r.name === 'body'))).toEqual([]);
    const out = await page.locator('#sanitizer-sandbox').evaluate((el) => el.innerHTML);
    expect(out).toBe(html);
  });

  test('style, event-handler, cite and datetime attributes are stripped from <mark>, <del>, <ins>', async ({ page }) => {
    for (const tag of ['mark', 'del', 'ins']) {
      await sanitizeInto(
        page,
        `<${tag} style="color: red" onclick="alert(1)" onmouseover="alert(2)" `
          + `cite="https://example.com/why" datetime="2026-01-01" class="important">x</${tag}>`
      );
      const el = page.locator(`#sanitizer-sandbox ${tag}`);
      await expect(el, `<${tag}> survives`).toHaveCount(1);
      await expect(el).toHaveText('x');
      const attrs = await el.evaluate((node) => node.getAttributeNames().sort());
      expect(attrs, `<${tag}> keeps only class`).toEqual(['class']);
    }
  });

  test('mutation-XSS via the classic noscript template-parsing trick is neutralized', async ({ page }) => {
    const payload = '<noscript><p title="</noscript><img src=x onerror=alert(1)>">';
    await sanitizeInto(page, payload);
    const sandbox = page.locator('#sanitizer-sandbox');
    await expect(sandbox.locator('noscript'), '<noscript> stripped').toHaveCount(0);
    // The mutation-XSS payload tries to reparse an <img onerror>; the
    // RETURN_DOM_FRAGMENT + appendChild path must not yield one.
    const onerrorCount = await sandbox.evaluate((el) =>
      el.querySelectorAll('img[onerror]').length
    );
    expect(onerrorCount).toBe(0);
  });

  test('removal log captures stripped content and attributes', async ({ page }) => {
    const result = await page.evaluate(() => {
      const sandbox = document.getElementById('sanitizer-sandbox');
      sandbox.innerHTML = '';
      window.__sanitizedHtml.clearRemovalLog();
      window.__sanitizedHtml.sanitizeAndAppend(
        sandbox,
        '<script>alert(1)</script><p style="color:red">ok</p>'
      );
      return {
        summary: window.__sanitizedHtml.sanitizerRemovalLog.flatMap((entry) => entry.removed),
        sandboxHtml: sandbox.innerHTML
      };
    });
    expect(Array.isArray(result.summary)).toBe(true);
    expect(result.summary.length).toBeGreaterThan(0);
    // The <script> is stripped from the rendered DOM, regardless of how
    // DOMPurify reports it in the removed array (its FORBID_CONTENTS path
    // may report the body wrapper rather than the script node).
    expect(result.sandboxHtml).not.toContain('<script');
    // The style attribute strip on <p> IS reported per-attribute.
    expect(
      result.summary.find((entry) => entry.kind === 'attribute' && entry.name === 'style'),
      'style attribute removal recorded with kind="attribute", name="style"'
    ).toBeTruthy();
  });

  test('dev log gating: setDevLogEnabled toggles console.warn emission', async ({ page }) => {
    const warnings = [];
    page.on('console', (msg) => {
      if (msg.type() === 'warning' || msg.type() === 'warn') {
        warnings.push(msg.text());
      }
    });

    await page.evaluate(() => window.__sanitizedHtml.setDevLogEnabled(true));
    await sanitizeInto(page, '<script>x</script><p>ok</p>');
    await expect.poll(() => warnings.filter((w) => w.includes('[sanitized-html]')).length)
      .toBeGreaterThan(0);

    const enabledCount = warnings.filter((w) => w.includes('[sanitized-html]')).length;

    await page.evaluate(() => window.__sanitizedHtml.setDevLogEnabled(false));
    await sanitizeInto(page, '<iframe src="x"></iframe><p>ok</p>');
    await page.waitForTimeout(100);
    expect(warnings.filter((w) => w.includes('[sanitized-html]')).length).toBe(enabledCount);
  });

  test('sanitizeAndAppend rejects a non-DOM target', async ({ page }) => {
    const error = await page.evaluate(() => {
      try {
        window.__sanitizedHtml.sanitizeAndAppend(null, '<p>x</p>');
        return null;
      } catch (e) {
        return e && e.message ? e.message : String(e);
      }
    });
    expect(error).toMatch(/targetEl/i);
  });

  test('sanitizeAndAppend uses appendChild (does not replace existing children)', async ({ page }) => {
    const html = await page.evaluate(() => {
      const sandbox = document.getElementById('sanitizer-sandbox');
      sandbox.innerHTML = '<p class="existing">keep</p>';
      window.__sanitizedHtml.sanitizeAndAppend(sandbox, '<p>added</p>');
      return Array.from(sandbox.querySelectorAll('p')).map((p) => p.textContent);
    });
    expect(html).toEqual(['keep', 'added']);
  });

  // Structural assertions on a representative questionHtml payload.
  // The questionHtml property is not yet wired into the renderer (session 2
  // lands that path); this test confirms the helper produces the expected
  // DOM shape so session 2 can rely on it.
  test('structural assertion: realistic questionHtml renders intact', async ({ page }) => {
    const sampleQuestionHtml = [
      '<p>Enter the patient\'s preferred <strong>contact channel</strong>',
      '(see <a href="https://example.org/contact-policy">contact policy</a>).</p>',
      '<table>',
      '<thead><tr><th>Channel</th><th>Code</th></tr></thead>',
      '<tbody>',
      '<tr><td>Phone</td><td><code>tel</code></td></tr>',
      '<tr><td>Email</td><td><code>email</code></td></tr>',
      '</tbody>',
      '</table>'
    ].join('');

    await sanitizeInto(page, sampleQuestionHtml);
    const sandbox = page.locator('#sanitizer-sandbox');

    await expect(sandbox.locator('p')).toHaveCount(1);
    await expect(sandbox.locator('p strong')).toHaveText('contact channel');
    const link = sandbox.locator('p a');
    await expect(link).toHaveText('contact policy');
    await expect(link).toHaveAttribute('href', 'https://example.org/contact-policy');
    await expect(sandbox.locator('table thead th')).toHaveCount(2);
    await expect(sandbox.locator('table tbody tr')).toHaveCount(2);
    await expect(sandbox.locator('table tbody td code').first()).toHaveText('tel');
  });

  test('structural assertion: malicious questionHtml is neutralized in-place', async ({ page }) => {
    const malicious = [
      '<p>Legitimate intro.</p>',
      '<script>window.__pwned = true;</script>',
      '<a href="javascript:alert(1)">do not click</a>',
      '<img src="x" onerror="window.__pwned = true">',
      '<p style="color:red">Trailing prose.</p>'
    ].join('');

    await sanitizeInto(page, malicious);
    const sandbox = page.locator('#sanitizer-sandbox');

    await expect(sandbox.locator('p')).toHaveCount(2);
    await expect(sandbox.locator('script')).toHaveCount(0);
    await expect(sandbox.locator('a')).not.toHaveAttribute('href', /./);
    await expect(sandbox.locator('img')).not.toHaveAttribute('onerror', /./);
    await expect(sandbox.locator('p').nth(1)).not.toHaveAttribute('style', /./);

    const pwned = await page.evaluate(() => Boolean(window.__pwned));
    expect(pwned).toBe(false);
  });
});

test.describe('sanitized-html: questionHtml + html-block end-to-end via sample fixtures', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      delete window.showOpenFilePicker;
      delete window.showSaveFilePicker;
    });
    await page.goto('/index.html');
  });

  test('benign sample renders questionHtml hosts on typed fields and an html-block', async ({ page }) => {
    await openFormWithFallback(page, BENIGN_SAMPLE_PATH);

    // html-block renders its own host (no input) carrying the sanitized HTML.
    const htmlBlock = page.locator('[data-field-id="intake-instructions"] .html-block');
    await expect(htmlBlock).toHaveCount(1);
    await expect(htmlBlock.locator('p strong')).toHaveText('income source');
    await expect(htmlBlock.locator('table thead th')).toHaveCount(2);
    await expect(htmlBlock.locator('table tbody tr')).toHaveCount(3);
    await expect(htmlBlock.locator('table tbody td code').first()).toHaveText('W');

    // Typed-field questionHtml hosts replace the standard label rendering.
    const dropdownQuestion = page.locator(
      '[data-field-id="preferred-contact-channel"] .field-question-html'
    );
    await expect(dropdownQuestion).toHaveCount(1);
    await expect(dropdownQuestion.locator('strong')).toHaveText('preferred contact channel');
    await expect(dropdownQuestion.locator('a')).toHaveAttribute(
      'href', 'https://example.org/contact-policy'
    );

    const currencyQuestion = page.locator(
      '[data-field-id="weekly-income"] .field-question-html'
    );
    await expect(currencyQuestion).toHaveCount(1);
    await expect(currencyQuestion.locator('em')).toHaveText('average');
    await expect(currencyQuestion.locator('code')).toHaveText('W');

    // The question shown is the control's label (WCAG 2.5.3): the control is
    // named by the question host, not by the unseen fieldLabel.
    const dropdown = page.locator('[data-field-id="preferred-contact-channel"] select');
    await expect(dropdown).not.toHaveAttribute('aria-label', /.+/);
    await expect(dropdown).toHaveAttribute('aria-labelledby', await dropdownQuestion.getAttribute('id'));
    await expect(dropdown).toHaveAccessibleName(/preferred contact channel/i);

    // A field WITHOUT questionHtml still renders helpText normally.
    const notesHelp = page.locator('[data-field-id="additional-notes"] .field-help');
    await expect(notesHelp).toHaveCount(1);
    await expect(notesHelp).toHaveText(/Plain helpText still works/);
  });

  test('malicious sample strips script/onerror/javascript: but keeps surrounding text', async ({ page }) => {
    await openFormWithFallback(page, MALICIOUS_SAMPLE_PATH);

    const htmlBlock = page.locator('[data-field-id="malicious-instructions"] .html-block');
    await expect(htmlBlock).toHaveCount(1);

    // Dangerous payloads are absent from the DOM.
    await expect(htmlBlock.locator('script')).toHaveCount(0);
    await expect(htmlBlock.locator('a')).not.toHaveAttribute('href', /./);
    await expect(htmlBlock.locator('img')).not.toHaveAttribute('onerror', /./);
    await expect(htmlBlock.locator('noscript')).toHaveCount(0);
    const onerrorImgs = await htmlBlock.evaluate((el) => el.querySelectorAll('img[onerror]').length);
    expect(onerrorImgs).toBe(0);

    // The style attribute on the second paragraph is stripped.
    const paragraphs = htmlBlock.locator('p');
    const styleHits = await paragraphs.evaluateAll((nodes) =>
      nodes.filter((p) => p.hasAttribute('style')).length
    );
    expect(styleHits).toBe(0);

    // Legitimate prose still renders.
    await expect(htmlBlock).toContainText('Legitimate intro paragraph.');
    await expect(htmlBlock).toContainText('Trailing legitimate paragraph.');

    // The typed-field questionHtml is also sanitized — no global is set.
    const applicantQuestion = page.locator(
      '[data-field-id="applicant-name"] .field-question-html'
    );
    await expect(applicantQuestion).toHaveCount(1);
    await expect(applicantQuestion.locator('script')).toHaveCount(0);
    const applicantOnclickHits = await applicantQuestion.evaluate((el) =>
      el.querySelectorAll('p[onclick]').length
    );
    expect(applicantOnclickHits).toBe(0);
    await expect(applicantQuestion.locator('a')).not.toHaveAttribute('href', /./);

    const pwned = await page.evaluate(() => Boolean(window.__xssRegressionPwned));
    expect(pwned).toBe(false);
  });

  test('html-block field is skipped by validation summary and pre-fill issues panel', async ({ page }) => {
    await openFormWithFallback(page, BENIGN_SAMPLE_PATH);

    // The benign sample is blank — required fields surface in the pre-fill
    // issues panel. The html-block must NOT appear in either listing.
    const prefillPanel = page.locator('#prefill-issues');
    await expect(prefillPanel).toBeVisible();

    const issueLabels = await prefillPanel.locator('.prefill-issues-label').allInnerTexts();
    expect(issueLabels.length).toBeGreaterThan(0);
    expect(issueLabels.some((t) => t.includes('Income reporting instructions'))).toBe(false);
    expect(issueLabels.some((t) => t.toLowerCase().includes('instructions'))).toBe(false);
    expect(issueLabels.some((t) => t.includes('Preferred contact channel'))).toBe(true);
    expect(issueLabels.some((t) => t.includes('Weekly income'))).toBe(true);

    // The html-block also does not appear in the validation summary detail line.
    const summary = page.locator('#validation-summary');
    if (await summary.isVisible()) {
      const summaryText = (await summary.innerText()).toLowerCase();
      expect(summaryText.includes('income reporting instructions')).toBe(false);
    }
  });
});
