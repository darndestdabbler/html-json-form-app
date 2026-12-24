// @ts-check
// WCAG 2.1 checks axe-core does not make, run on every sample read from
// renderer/samples/ (through tests/utils/wcag-checks.js), so a new sample is
// checked without editing this spec.

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const {
  SAMPLES,
  openSample,
  horizontalOverflow,
  cutOffControls,
  applyTextSpacing,
  clippedText,
  overlappingText,
  keyboardWalk,
} = require('./utils/wcag-checks');

const REFLOW_WIDTHS = [320, 640];

test('has samples to check', () => {
  expect(SAMPLES.length).toBeGreaterThan(0);
});

test.describe('Reflow (SC 1.4.10, 1.4.4)', () => {
  for (const width of REFLOW_WIDTHS) {
    for (const sample of SAMPLES) {
      test(`reflow at ${width}px: ${sample}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openSample(page, sample);

        const overflow = await horizontalOverflow(page);
        expect(overflow.page, `${sample} at ${width}px scrolls sideways by ${overflow.page}px`).toBe(0);
        expect(overflow.scrollers, `${sample} at ${width}px has containers that scroll sideways`).toEqual([]);

        const cutOff = await cutOffControls(page);
        expect(cutOff, `${sample} at ${width}px cuts off controls`).toEqual([]);
      });
    }
  }
});

test.describe('Keyboard (SC 2.1.1, 2.1.2, 2.4.3)', () => {
  for (const sample of SAMPLES) {
    test(`keyboard: Tab from the top reaches and leaves every control in document order — ${sample}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openSample(page, sample);

      // The walk asks the browser whether links are on Tab. They are in
      // Chromium, Firefox and WebKit's Linux build, and there they are
      // expected stops. They are not in WebKit's Windows build, as in Safari
      // by default; there a link is held to staying in the tab order
      // (tabIndex >= 0) and every other control to the full walk. Reaching
      // links in real Safari is the manual checklist's Safari pass.
      const walk = await keyboardWalk(page);
      expect(walk.links.filter((link) => link.tabIndex < 0), `${sample}: links taken out of the tab order`).toEqual([]);
      expect(walk.expected.length, `${sample} has controls to reach`).toBeGreaterThan(0);
      // 2.1.2: focus never stays on one control.
      expect(walk.traps, `${sample}: focus trapped`).toEqual([]);
      // 2.1.1: every visible, enabled control is reached.
      expect(walk.unreached, `${sample}: controls Tab never reaches`).toEqual([]);
      // 2.4.3: in document order, each reached once on the way down.
      expect(walk.visited, `${sample}: Tab order differs from document order`).toEqual(walk.expected);
    });
  }

  test('keyboard: a visible text field taken out of the tab order is reported unreached', async ({ page }) => {
    // Guards the walk against only expecting what is already in the tab order.
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSample(page, 'simple-contact.form.json');
    const field = page.locator('#form-sections input[type="text"]').first();
    await field.evaluate((el) => el.setAttribute('tabindex', '-1'));
    const fieldKey = await page.evaluate(() => {
      const el = document.querySelector('#form-sections input[type="text"]');
      return `input${el.id ? `#${el.id}` : ''}`;
    });

    const walk = await keyboardWalk(page);
    expect(walk.unreached.some((key) => key.startsWith(`${fieldKey}@`)), `${fieldKey} should be unreached`).toBe(true);
  });

  test('keyboard: a visible control made from a role alone, with no tabindex, is reported unreached', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSample(page, 'simple-contact.form.json');
    await page.evaluate(() => {
      const fake = document.createElement('div');
      fake.id = 'role-only-button';
      fake.setAttribute('role', 'button');
      fake.textContent = 'Pretend button';
      document.getElementById('form-sections').appendChild(fake);
    });

    const walk = await keyboardWalk(page);
    expect(walk.unreached.some((key) => key.startsWith('div#role-only-button@')), 'role-only button should be unreached').toBe(true);
  });
});

// The code that unlocks a gated sample, as tests/access-code-gate.spec.js
// uses it, so the gated fields are checked too.
const ACCESS_CODES = {
  'access-coded-sample.form.json': 'b3a8c5f6-2d7e-4f1a-9b0c-5e2d8a1f3b04',
};

async function openAndUnlock(page, sample) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSample(page, sample);
  if (ACCESS_CODES[sample]) {
    await page.locator('#access-code-input').fill(ACCESS_CODES[sample]);
    await page.locator('#access-code-unlock-button').click();
    await expect(page.locator('#access-code-gate')).toBeHidden();
  }
}

function fieldsWithAutocomplete(sample) {
  const form = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'renderer', 'samples', sample), 'utf8'));
  const found = [];
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (node && typeof node === 'object') {
      if (node.fieldId && typeof node.autocomplete === 'string') {
        found.push({ fieldId: node.fieldId, autocomplete: node.autocomplete });
      }
      Object.values(node).forEach(walk);
    }
  };
  walk(form.sections);
  return found;
}

test.describe('Errors (SC 3.3.1, 3.3.3, 4.1.3)', () => {
  for (const sample of SAMPLES) {
    test(`errors: each shown error marks its control invalid and describes it, in a status summary — ${sample}`, async ({ page }) => {
      await openAndUnlock(page, sample);

      // Errors show as a person leaves each field: Tab through every control.
      await keyboardWalk(page);

      const report = await page.evaluate(() => {
        const problems = [];
        const shown = [...document.querySelectorAll('.field-error')]
          .filter((el) => !el.hidden && el.getClientRects().length > 0 && el.textContent.trim());
        for (const message of shown) {
          const field = message.closest('.field');
          const control = field && [...field.querySelectorAll('[aria-describedby]')]
            .find((el) => el.getAttribute('aria-describedby').split(/\s+/).includes(message.id));
          if (!control) {
            problems.push(`"${message.textContent.trim()}" (#${message.id}) describes no control`);
          } else if (control.getAttribute('aria-invalid') !== 'true') {
            problems.push(`#${control.id} shows "${message.textContent.trim()}" without aria-invalid="true"`);
          }
        }
        for (const control of document.querySelectorAll('[aria-invalid="true"]')) {
          if (control.getClientRects().length === 0) continue;
          const ids = (control.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
          const text = ids.map((id) => document.getElementById(id))
            .filter((el) => el && !el.hidden)
            .map((el) => el.textContent.trim())
            .join(' ');
          if (!text) problems.push(`#${control.id} is aria-invalid but described by no message`);
        }
        const summary = document.getElementById('validation-summary');
        const summaryIsStatus = Boolean(summary)
          && (summary.getAttribute('role') === 'status' || summary.getAttribute('aria-live') === 'polite');
        return { problems, shownCount: shown.length, summaryIsStatus };
      });

      expect(report.problems, `${sample}: errors not tied to their controls`).toEqual([]);
      expect(report.summaryIsStatus, `${sample}: #validation-summary is not a status region`).toBe(true);
    });
  }

  test('errors: a form with errors to show shows them through the controls (branded-contact)', async ({ page }) => {
    // Guards the per-sample checks against passing on nothing: a blank form
    // with required fields must show errors once its fields are left.
    await openAndUnlock(page, 'branded-contact.form.json');
    await keyboardWalk(page);
    await expect(page.locator('.field-error:visible').first()).toBeVisible();
    await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
  });
});

test.describe('Label in name (SC 2.5.3)', () => {
  for (const sample of SAMPLES) {
    test(`label in name: an aria-label contains the visible label's text — ${sample}`, async ({ page }) => {
      await openAndUnlock(page, sample);

      const mismatches = await page.evaluate(() => {
        const normalize = (text) => text.replace(/\s+/g, ' ').trim().toLowerCase();
        // The visible label as the pieces a person reads: each text run
        // outside aria-hidden content (a label and its separate count badge
        // are two pieces).
        const visiblePieces = (el) => {
          const pieces = [];
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            if (node.parentElement.closest('[aria-hidden="true"]')) continue;
            const text = normalize(node.textContent);
            if (text) pieces.push(text);
          }
          return pieces;
        };
        const visibleLabelOf = (control) => {
          if (control.labels && control.labels.length) return visiblePieces(control.labels[0]);
          const field = control.closest('.field');
          if (field) {
            const label = field.querySelector(':scope > label, :scope > .field-label, :scope > .field-question-html');
            if (label) return visiblePieces(label);
          }
          if (control.matches('button, a')) return visiblePieces(control);
          return [];
        };
        const found = [];
        for (const control of document.querySelectorAll('[aria-label]')) {
          if (control.getClientRects().length === 0) continue;
          if (!control.matches('a[href], button, input, select, textarea, [role="textbox"], [role="group"], [role="radiogroup"], [role="tab"]')) continue;
          const name = normalize(control.getAttribute('aria-label'));
          const missing = visibleLabelOf(control).filter((piece) => !name.includes(piece));
          if (missing.length) {
            found.push(`${control.tagName.toLowerCase()}#${control.id}: aria-label "${name}" does not contain visible "${missing.join('" / "')}"`);
          }
        }
        return found;
      });

      expect(mismatches, `${sample}: accessible names that do not contain the visible label`).toEqual([]);
    });
  }
});

test.describe('Input purpose (SC 1.3.5)', () => {
  for (const sample of SAMPLES) {
    test(`input purpose: every field with autocomplete renders it on its control — ${sample}`, async ({ page }) => {
      const expected = fieldsWithAutocomplete(sample);
      await openAndUnlock(page, sample);

      for (const { fieldId, autocomplete } of expected) {
        const controls = page.locator(`.field[data-field-id="${fieldId}"] input`);
        const count = await controls.count();
        expect(count, `${sample}: ${fieldId} renders a control`).toBeGreaterThan(0);
        for (let index = 0; index < count; index += 1) {
          await expect(controls.nth(index), `${sample}: ${fieldId}`).toHaveAttribute('autocomplete', autocomplete);
        }
      }
    });
  }
});

test.describe('Text spacing (SC 1.4.12)', () => {
  for (const sample of SAMPLES) {
    test(`text spacing: ${sample}`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await openSample(page, sample);
      // line-height 1.5, paragraph spacing 2em, letter spacing 0.12em and
      // word spacing 0.16em, applied to every element.
      await applyTextSpacing(page);

      const clipped = await clippedText(page);
      expect(clipped, `${sample}: text clipped with spacing applied`).toEqual([]);

      const overlaps = await overlappingText(page);
      expect(overlaps, `${sample}: text overlaps with spacing applied`).toEqual([]);

      const cutOff = await cutOffControls(page);
      expect(cutOff, `${sample}: controls cut off with spacing applied`).toEqual([]);
    });
  }

  test('text spacing: a long file name with no spaces is shown whole in the top bar', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openSample(page, 'simple-contact.form.json');
    const name = `${'quarterlysupplierreview'.repeat(6)}.form.json`;
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('#open-button').click();
    await (await chooserPromise).setFiles({
      name,
      mimeType: 'application/json',
      buffer: fs.readFileSync(path.resolve(__dirname, '..', 'renderer', 'samples', 'simple-contact.form.json')),
    });
    const fileName = page.locator('#topbar-filename');
    await expect(fileName).toHaveText(name);
    await applyTextSpacing(page);

    expect(await fileName.evaluate((el) => el.scrollWidth - el.clientWidth), 'file name wider than its box').toBeLessThanOrEqual(1);
    expect(await clippedText(page), 'text clipped').toEqual([]);
    expect(await overlappingText(page), 'text overlaps').toEqual([]);
    const nameBox = await fileName.boundingBox();
    const barBox = await page.locator('#topbar').boundingBox();
    expect(nameBox.y, 'file name starts inside the top bar').toBeGreaterThanOrEqual(barBox.y);
    expect(nameBox.y + nameBox.height, 'file name ends inside the top bar').toBeLessThanOrEqual(barBox.y + barBox.height);
  });
});
