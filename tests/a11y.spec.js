// @ts-check
const path = require('path');
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const {
  expectFocusIndicatorContrast,
  _internal: { relativeLuminance, contrastRatio, parseCssColor, composite },
} = require('./utils/focus-contrast');

const SAMPLES = [
  'ai-question-html.form.json',
  'branded-contact.form.json',
  'broken-prefill.form.json',
  'employee-onboarding.form.json',
  'expense-report.form.json',
  'follow-up-review.form.json',
  'simple-contact.form.json',
];

const TOPBAR_ACTION_BUTTON_IDS = {
  open: 'open-button',
  save: 'save-button',
  markComplete: 'mark-complete-button',
};

const consoleErrorsByPage = new WeakMap();

function samplePath(sampleName) {
  return path.resolve(__dirname, '..', 'renderer', 'samples', sampleName);
}

async function openFormWithFallback(page, filePath, triggerSelector = '#open-button') {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator(triggerSelector).click();
  const chooser = await chooserPromise;
  await chooser.setFiles(filePath);
}

async function trackConsoleErrors(page) {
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
}

async function assertNoConsoleErrors(page) {
  const consoleErrors = consoleErrorsByPage.get(page) || [];
  expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
}

async function focusedFieldDescriptor(page) {
  return page.evaluate(() => {
    const active = document.activeElement;
    if (!active) {
      return null;
    }
    const fieldEl = active.closest('.field');
    if (!fieldEl) {
      return { tagName: active.tagName, id: active.id || null, fieldId: null };
    }
    return {
      tagName: active.tagName,
      id: active.id || null,
      fieldId: fieldEl.dataset.fieldId || null,
      sectionId: fieldEl.dataset.sectionId || null,
      tabId: fieldEl.dataset.tabId || null,
      rowIndex: fieldEl.dataset.rowIndex || null,
    };
  });
}

async function focusFirstControlInField(page, fieldSelector) {
  const focusable = page.locator(fieldSelector).locator('input, select, textarea, button').first();
  await focusable.focus();
  return focusable;
}

// Walk Tab presses until exactly `expectedOrder.length` distinct fieldIds
// have been visited, deduping consecutive entries with the same fieldId (so
// intra-field tab cycling on segmented inputs like <input type="date">
// collapses to one entry).
async function visitedFieldIdsViaTab(page, expectedOrder, maxSteps = 80) {
  const visited = [];
  const initial = await focusedFieldDescriptor(page);
  visited.push(initial?.fieldId ?? null);

  for (let step = 0; step < maxSteps && visited.length < expectedOrder.length; step += 1) {
    await page.keyboard.press('Tab');
    const descriptor = await focusedFieldDescriptor(page);
    const fieldId = descriptor?.fieldId ?? null;
    if (visited[visited.length - 1] !== fieldId) {
      visited.push(fieldId);
    }
  }

  return visited;
}

test.describe('axe-core a11y scan', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  async function expectNoSeriousAxeViolations(page, label) {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    const violations = results.violations;
    const seriousOrCritical = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    const minorOrModerate = violations.filter((v) => v.impact === 'minor' || v.impact === 'moderate');

    if (minorOrModerate.length > 0) {
      const summary = minorOrModerate
        .map((v) => `${v.id} (${v.impact}, ${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'})`)
        .join(', ');
      console.warn(`axe-core ${label}: ${minorOrModerate.length} minor/moderate violation(s): ${summary}`);
    }

    const failureSummary = seriousOrCritical
      .map((v) => {
        const targets = v.nodes.map((n) => n.target.join(' ')).join('; ');
        return `  - ${v.id} [${v.impact}] (${v.nodes.length} node${v.nodes.length === 1 ? '' : 's'}): ${v.help} — targets: ${targets}`;
      })
      .join('\n');
    const failureMessage = seriousOrCritical.length > 0
      ? `axe-core found serious/critical violations on ${label}:\n${failureSummary}`
      : '';

    expect(seriousOrCritical, failureMessage).toEqual([]);
  }

  for (const sampleName of SAMPLES) {
    test(`axe-core scan: ${sampleName}`, async ({ page }) => {
      await openFormWithFallback(page, samplePath(sampleName));
      await expect(page.locator('#form-sections')).toBeVisible();

      await expectNoSeriousAxeViolations(page, sampleName);
    });
  }

  test('axe-core scan: follow-up-review.form.json with Needs attention on', async ({ page }) => {
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const attention = page.locator('#navigation-pane .nav-filter-button[data-filter="attention"]');
    await attention.click();
    await expect(attention).toHaveAttribute('aria-pressed', 'true');

    await expectNoSeriousAxeViolations(page, 'follow-up-review.form.json (Needs attention)');
  });
});

test.describe('Region-level focus and tab order', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('standard section: Tab visits fields in declared fieldId order', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const expectedOrder = ['full-name', 'email-address', 'phone-number', 'message'];

    await focusFirstControlInField(
      page,
      '#section-contact-details .field[data-field-id="full-name"]',
    );

    const visited = await visitedFieldIdsViaTab(page, expectedOrder);
    expect(visited).toEqual(expectedOrder);
  });

  test('repeating section: Tab visits row fields in declared fieldId order; add/remove row reachable outside primary sequence', async ({ page }) => {
    await openFormWithFallback(page, samplePath('expense-report.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const expectedRowOrder = ['expense-date', 'expense-category', 'amount', 'notes'];

    await focusFirstControlInField(
      page,
      '#section-expense-lines .field[data-section-id="expense-lines"][data-row-index="0"][data-field-id="expense-date"]',
    );

    const visited = await visitedFieldIdsViaTab(page, expectedRowOrder, 80);
    expect(visited).toEqual(expectedRowOrder);

    const expenseSection = page.locator('#section-expense-lines');
    const addRow = expenseSection.getByRole('button', { name: 'Add Row' });
    const removeRow = expenseSection.getByRole('button', { name: 'Remove Row' });
    await expect(addRow).toBeVisible();
    await expect(removeRow).toBeVisible();
    await expect(addRow).toBeEnabled();

    const addRowReachable = await addRow.evaluate((btn) => btn.tabIndex >= 0 && !btn.hasAttribute('disabled'));
    expect(addRowReachable).toBe(true);

    // Remove Row may be disabled when row count equals minRows, but the
    // button should still be in the tab order (tabIndex >= 0) so a keyboard
    // user can land on it once row count permits removal.
    const removeRowInTabOrder = await removeRow.evaluate((btn) => btn.tabIndex >= 0);
    expect(removeRowInTabOrder).toBe(true);
  });

  test('tabbed section: Tab visits active tab fields in declared fieldId order', async ({ page }) => {
    await openFormWithFallback(page, samplePath('employee-onboarding.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    // The fixture's saved configuration may activate any tab; the assertion
    // here is that within the active tab, tab traversal follows declared
    // fieldId order. Activate the personal-info tab explicitly so the test
    // is deterministic and exercises a tab that mixes input/email/date/radio.
    await page.locator('#section-onboarding-details .tab-button[data-tab-id="personal-info"]').click();
    await expect(page.locator('#section-onboarding-details .tab-button[data-tab-id="personal-info"]')).toHaveAttribute('aria-selected', 'true');

    const expectedOrder = ['first-name', 'last-name', 'personal-email', 'birth-date', 'preferred-contact'];

    await focusFirstControlInField(
      page,
      '#section-onboarding-details .field[data-tab-id="personal-info"][data-field-id="first-name"]',
    );

    const visited = await visitedFieldIdsViaTab(page, expectedOrder, 80);
    expect(visited).toEqual(expectedOrder);
  });
});

test.describe('Workflow-level focus', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('first interaction: tabbing past header chrome lands on the first field of the first visible section', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    await page.evaluate(() => {
      document.body.setAttribute('tabindex', '-1');
      document.body.focus();
    });

    let landedFieldId = null;
    for (let step = 0; step < 50; step += 1) {
      await page.keyboard.press('Tab');
      const insideFormSections = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active) {
          return false;
        }
        const sections = document.getElementById('form-sections');
        return Boolean(sections && sections.contains(active));
      });
      if (insideFormSections) {
        landedFieldId = (await focusedFieldDescriptor(page))?.fieldId;
        break;
      }
    }

    expect(landedFieldId).toBe('full-name');
    // NOTE: rework-proposal.md §5g says "first focusable element after the
    // topbar's Open / Save is the first field of the first visible section."
    // Document order also places #submitted-by-input and any topbar badges
    // between the topbar's Save button and #form-sections. This assertion
    // is intentionally framed as "first focusable INSIDE #form-sections" so
    // it stays robust regardless of header-chrome composition. The gated
    // variant (an accessCode input becomes the first focusable) is the
    // access-code-gate set's responsibility per the spec.
  });

  test('completed form: the top bar reaches Open Form, Save, then Mark Feedback as Complete by Tab', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    // simple-contact loads complete, so Mark Feedback as Complete is enabled
    // and focusable. The top bar is the one place to save and finish: there
    // is no action row after the form.
    await expect(page.locator(`#${TOPBAR_ACTION_BUTTON_IDS.markComplete}`)).toBeEnabled();

    await page.locator(`#${TOPBAR_ACTION_BUTTON_IDS.open}`).focus();

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe(TOPBAR_ACTION_BUTTON_IDS.save);

    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement && document.activeElement.id)).toBe(TOPBAR_ACTION_BUTTON_IDS.markComplete);
  });
});

// Custom focus-ring contrast assertion. Supplements axe-core, which does not
// score the contrast of the focus indicator itself in the rule-set version
// pinned by this suite (per rework-proposal.md §5g and the session-2 spec).
test.describe('Focus-visibility custom contrast assertion', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  test('focus indicator >= 3:1 contrast for representative interactive controls (simple-contact)', async ({ page }) => {
    await openFormWithFallback(page, samplePath('simple-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    // Representative interactive surfaces: topbar control, text input,
    // textarea, and the top bar's Save and Mark Feedback as Complete.
    const targets = [
      { name: 'topbar Open button', locator: page.locator('#open-button') },
      {
        name: 'text input (full-name)',
        locator: page
          .locator('#section-contact-details .field[data-field-id="full-name"]')
          .locator('input, select, textarea')
          .first(),
      },
      {
        name: 'textarea (message)',
        locator: page
          .locator('#section-contact-details .field[data-field-id="message"]')
          .locator('textarea')
          .first(),
      },
      { name: 'topbar Save button', locator: page.locator('#save-button') },
      { name: 'topbar Mark Feedback as Complete button', locator: page.locator('#mark-complete-button') },
    ];

    for (const target of targets) {
      await expectFocusIndicatorContrast(page, target.locator, { minContrast: 3 });
    }
  });

  test('focus indicator >= 3:1 contrast for the navigation filter and the follow-up callout (follow-up-review)', async ({ page }) => {
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();

    const all = page.locator('#navigation-pane .nav-filter-button[data-filter="all"]');
    const attention = page.locator('#navigation-pane .nav-filter-button[data-filter="attention"]');

    // The helper measures the ring against the first opaque background it
    // finds, starting at the element itself, so each filter button is
    // measured while it is the unpressed one of the pair.
    await expectFocusIndicatorContrast(page, attention, { minContrast: 3 });
    await attention.click();
    await expectFocusIndicatorContrast(page, all, { minContrast: 3 });

    const openCallout = page.locator('.field[data-field-id="service-summary"] .field-follow-up-action');
    await expect(openCallout).toHaveText('No change needed');
    await expectFocusIndicatorContrast(page, openCallout, { minContrast: 3 });

    const addressedCallout = page.locator('.field[data-field-id="iso-certified"] .field-follow-up-action');
    await expect(addressedCallout).toHaveText('Reopen');
    await expectFocusIndicatorContrast(page, addressedCallout, { minContrast: 3 });
  });
});

test.describe('Print-mode a11y', () => {
  test.beforeEach(async ({ page }) => {
    await trackConsoleErrors(page);
  });

  test.afterEach(async ({ page }) => {
    await assertNoConsoleErrors(page);
  });

  // 9pt ≈ 12px at 96 DPI (1pt = 1.333...px). The minimum print body text
  // size in §5g maps to 12px in CSS computed styles, which is what
  // getComputedStyle returns when emulateMedia({ media: 'print' }) is active.
  const PRINT_MIN_FONT_SIZE_PX = 12;

  for (const sampleName of SAMPLES) {
    test(`print: all visible #form-sections text >= 9pt (12px) — ${sampleName}`, async ({ page }) => {
      await openFormWithFallback(page, samplePath(sampleName));
      await expect(page.locator('#form-sections')).toBeVisible();
      await page.emulateMedia({ media: 'print' });

      const offenders = await page.evaluate((minFontSizePx) => {
        const formSections = document.getElementById('form-sections');
        if (!formSections) return [];
        const found = [];
        // Walk text nodes; skip whitespace-only nodes and any text whose
        // ancestor chain has display:none / visibility:hidden in print mode.
        const walker = document.createTreeWalker(formSections, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const text = (node.textContent || '').trim();
            if (!text) return NodeFilter.FILTER_REJECT;
            let el = node.parentElement;
            while (el && el !== document.documentElement) {
              const cs = window.getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden') {
                return NodeFilter.FILTER_REJECT;
              }
              el = el.parentElement;
            }
            return NodeFilter.FILTER_ACCEPT;
          },
        });
        let node;
        while ((node = walker.nextNode())) {
          const parent = node.parentElement;
          if (!parent) continue;
          const fontSizePx = parseFloat(window.getComputedStyle(parent).fontSize);
          if (Number.isFinite(fontSizePx) && fontSizePx < minFontSizePx) {
            found.push({
              text: (node.textContent || '').trim().slice(0, 80),
              fontSizePx,
              tagName: parent.tagName,
              className: typeof parent.className === 'string' ? parent.className : null,
            });
          }
        }
        return found;
      }, PRINT_MIN_FONT_SIZE_PX);

      expect(
        offenders,
        offenders.length
          ? `Found ${offenders.length} text node(s) under 12px in print mode:\n${JSON.stringify(offenders, null, 2)}`
          : '',
      ).toEqual([]);
    });
  }

  test('print: branded primary color (required-badge marker) clears 3:1 against print background — branded-contact', async ({ page }) => {
    // colors.primary is the only brand color that renders in print on the
    // current renderer. colors.surface paints only the topbar background
    // and colors.onSurface only the .app-name color — both topbar children
    // are display:none in the @media print stylesheet, so they are not
    // visible on the printed page and cannot meaningfully be contrast-tested.
    // The required-badge marker is the canonical surface for primary-on-
    // print-background, and is treated as a non-text indicator per WCAG 2.1
    // SC 1.4.11 (3:1 minimum) because its glyph is aria-hidden="true".
    await openFormWithFallback(page, samplePath('branded-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const badge = page.locator('.required-badge').first();
    await expect(badge).toBeVisible();

    const measurement = await badge.evaluate((el) => {
      const cs = window.getComputedStyle(el);
      let bg = 'rgb(255, 255, 255)';
      let cur = el.parentElement;
      while (cur) {
        const c = window.getComputedStyle(cur).backgroundColor;
        const m = c.match(/rgba?\(([^)]+)\)/i);
        if (m) {
          const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
          const alpha = parts.length === 4 ? parts[3] : 1;
          if (alpha >= 0.95) {
            bg = c;
            break;
          }
        }
        cur = cur.parentElement;
      }
      return { color: cs.color, backgroundColor: bg };
    });

    const fgRgba = parseCssColor(measurement.color);
    const bgRgba = parseCssColor(measurement.backgroundColor);
    expect(fgRgba, `parseable foreground color from ${measurement.color}`).toBeTruthy();
    expect(bgRgba, `parseable background color from ${measurement.backgroundColor}`).toBeTruthy();
    const bgRgb = [bgRgba[0], bgRgba[1], bgRgba[2]];
    const fgRgb = fgRgba[3] < 1 ? composite(fgRgba, bgRgb) : [fgRgba[0], fgRgba[1], fgRgba[2]];
    const ratio = contrastRatio(fgRgb, bgRgb);

    expect(
      ratio,
      `Brand primary required-badge in print: ${measurement.color} on ${measurement.backgroundColor} measured ${ratio.toFixed(2)}:1; WCAG 2.1 SC 1.4.11 requires >= 3:1.`,
    ).toBeGreaterThanOrEqual(3);
  });

  test('print: section headers and field labels remain readable against print background — branded-contact', async ({ page }) => {
    // §5g requires that section headers, field labels, and field values
    // remain readable when brand colors are extreme. The print stylesheet
    // hard-codes body color #111111 on white background for non-brand text
    // (section heads, labels, values) — verify that here so a future tweak
    // that lets brand color bleed into structural text fails this check.
    await openFormWithFallback(page, samplePath('branded-contact.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const probes = [
      { selector: '.section-head h2', kind: 'section header', minContrast: 3 },
      // The renderer's text/email/textarea labels are bare <label for> elements
      // without a .field-label class (that class is reserved for group labels
      // and unsupported-field placeholders). Target the canonical <label>
      // markup so this probe applies to the common case in branded-contact.
      { selector: '.field label[for]', kind: 'field label', minContrast: 4.5 },
    ];

    for (const probe of probes) {
      const el = page.locator(probe.selector).first();
      await expect(el, `${probe.kind} present`).toBeVisible();
      const m = await el.evaluate((node) => {
        const cs = window.getComputedStyle(node);
        let bg = 'rgb(255, 255, 255)';
        let cur = node.parentElement;
        while (cur) {
          const c = window.getComputedStyle(cur).backgroundColor;
          const mm = c.match(/rgba?\(([^)]+)\)/i);
          if (mm) {
            const parts = mm[1].split(/[\s,/]+/).filter(Boolean).map(Number);
            const alpha = parts.length === 4 ? parts[3] : 1;
            if (alpha >= 0.95) {
              bg = c;
              break;
            }
          }
          cur = cur.parentElement;
        }
        return { color: cs.color, backgroundColor: bg, fontSize: cs.fontSize };
      });
      const fgRgba = parseCssColor(m.color);
      const bgRgba = parseCssColor(m.backgroundColor);
      const bgRgb = [bgRgba[0], bgRgba[1], bgRgba[2]];
      const fgRgb = fgRgba[3] < 1 ? composite(fgRgba, bgRgb) : [fgRgba[0], fgRgba[1], fgRgba[2]];
      const ratio = contrastRatio(fgRgb, bgRgb);
      expect(
        ratio,
        `${probe.kind} (${probe.selector}) in print: ${m.color} on ${m.backgroundColor} at ${m.fontSize} measured ${ratio.toFixed(2)}:1; required >= ${probe.minContrast}:1.`,
      ).toBeGreaterThanOrEqual(probe.minContrast);
    }
  });

  test('print: <mark>, <del> and <ins> keep their treatments — ai-question-html', async ({ page }) => {
    await openFormWithFallback(page, samplePath('ai-question-html.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const block = page.locator('[data-field-id="reporting-changes"] .html-block');
    const styles = {};
    for (const tag of ['mark', 'del', 'ins']) {
      const el = block.locator(tag).first();
      await expect(el, `<${tag}> visible in print`).toBeVisible();
      styles[tag] = await el.evaluate((node) => {
        const cs = window.getComputedStyle(node);
        return {
          background: cs.backgroundColor,
          decoration: cs.textDecorationLine,
          printColorAdjust: cs.printColorAdjust || cs.webkitPrintColorAdjust,
        };
      });
    }

    for (const tag of ['mark', 'del', 'ins']) {
      const bg = parseCssColor(styles[tag].background);
      expect(bg && bg[3] > 0, `<${tag}> keeps a background tint in print (${styles[tag].background})`).toBe(true);
      expect(styles[tag].printColorAdjust, `<${tag}> tint is printed`).toBe('exact');
    }
    expect(styles.del.decoration).toContain('line-through');
    expect(styles.ins.decoration).toContain('underline');
  });

  test('print: follow-up callouts keep their note and drop their buttons — follow-up-review', async ({ page }) => {
    await openFormWithFallback(page, samplePath('follow-up-review.form.json'));
    await expect(page.locator('#form-sections')).toBeVisible();
    await page.emulateMedia({ media: 'print' });

    const callouts = page.locator('.field-follow-up');
    await expect(callouts).toHaveCount(4);
    for (let index = 0; index < 4; index += 1) {
      const callout = callouts.nth(index);
      // Every tab panel prints, so the callout in the second tab shows too.
      await expect(callout.locator('.field-follow-up-note')).toBeVisible();
      await expect(callout.locator('.field-follow-up-lead')).toBeVisible();
      await expect(callout.locator('.field-follow-up-action')).toBeHidden();
    }
  });
});
