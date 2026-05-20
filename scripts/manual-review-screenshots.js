// @ts-check
// Capture manual-review screenshots and dev-log output for the
// sanitized-html session 2 checkpoint. Output lands in
// scripts/manual-review-output/.
const path = require('path');
const fs = require('fs/promises');
const { chromium } = require('playwright');

const REPO_ROOT = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.resolve(__dirname, 'manual-review-output');
const RENDERER = path.resolve(REPO_ROOT, 'renderer', 'index.html');
const BENIGN = path.resolve(REPO_ROOT, 'renderer', 'samples', 'ai-question-html.form.json');
const MALICIOUS = path.resolve(REPO_ROOT, 'renderer', 'samples', 'xss-regression.form.json');

const rendererUrl = (devFlag) =>
  `file://${RENDERER.replace(/\\/g, '/')}${devFlag ? '?dev=1' : ''}`;

async function openSample(page, samplePath) {
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#open-button').click();
  const chooser = await chooserPromise;
  await chooser.setFiles(samplePath);
  await page.waitForSelector('.field, .html-block');
}

async function main() {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });

  // Benign with dev flag — dev log should warn (or not, since benign HTML
  // contains no payload that DOMPurify strips).
  const benignPage = await ctx.newPage();
  await benignPage.addInitScript(() => {
    delete window.showOpenFilePicker;
    delete window.showSaveFilePicker;
  });
  const benignWarnings = [];
  benignPage.on('console', (msg) => {
    if (msg.type() === 'warn' && msg.text().includes('[sanitized-html]')) {
      benignWarnings.push(msg.text());
    }
  });
  await benignPage.goto(rendererUrl(true));
  await openSample(benignPage, BENIGN);
  await benignPage.screenshot({
    path: path.resolve(OUTPUT_DIR, 'benign-sample.png'),
    fullPage: true,
  });

  // Capture the dropdown aria-label as visible to AT.
  const dropdownAria = await benignPage.locator(
    '[data-field-id="preferred-contact-channel"] select'
  ).getAttribute('aria-label');

  // Confirm html-block is absent from the pre-fill issues panel labels.
  const prefillLabels = await benignPage.locator(
    '#prefill-issues .prefill-issues-label'
  ).allInnerTexts();

  // Malicious with dev flag — dev log should warn loudly.
  const maliciousPage = await ctx.newPage();
  await maliciousPage.addInitScript(() => {
    delete window.showOpenFilePicker;
    delete window.showSaveFilePicker;
  });
  const maliciousWarnings = [];
  maliciousPage.on('console', (msg) => {
    if (msg.type() === 'warning' || msg.type() === 'warn') {
      if (msg.text().includes('[sanitized-html]')) {
        maliciousWarnings.push(msg.text());
      }
    }
  });
  await maliciousPage.goto(rendererUrl(true));
  const devLogActiveBefore = await maliciousPage.evaluate(
    () => window.__sanitizedHtml.isDevLogEnabled()
  );
  await openSample(maliciousPage, MALICIOUS);
  await maliciousPage.waitForTimeout(200);
  const removalLogLen = await maliciousPage.evaluate(
    () => window.__sanitizedHtml.sanitizerRemovalLog.length
  );
  await maliciousPage.screenshot({
    path: path.resolve(OUTPUT_DIR, 'malicious-sample.png'),
    fullPage: true,
  });

  const pwned = await maliciousPage.evaluate(
    () => Boolean(window.__xssRegressionPwned)
  );
  const scriptCount = await maliciousPage.locator(
    '[data-field-id="malicious-instructions"] .html-block script'
  ).count();
  const onerrorCount = await maliciousPage.locator(
    '[data-field-id="malicious-instructions"] .html-block img[onerror]'
  ).count();
  const styleHits = await maliciousPage
    .locator('[data-field-id="malicious-instructions"] .html-block p')
    .evaluateAll((nodes) => nodes.filter((p) => p.hasAttribute('style')).length);
  const jsHref = await maliciousPage
    .locator('[data-field-id="malicious-instructions"] .html-block a')
    .getAttribute('href');

  await browser.close();

  const report = {
    benign: {
      screenshot: 'benign-sample.png',
      dropdownAriaLabel: dropdownAria,
      prefillIssueLabels: prefillLabels,
      devLogWarnings: benignWarnings.length,
    },
    malicious: {
      screenshot: 'malicious-sample.png',
      pwnedGlobalSet: pwned,
      scriptTagsInDom: scriptCount,
      imgOnerrorAttrCount: onerrorCount,
      paragraphStyleAttrCount: styleHits,
      anchorHrefAfterSanitize: jsHref,
      devLogFlagEnabled: devLogActiveBefore,
      sanitizerRemovalLogEntries: removalLogLen,
      devLogConsoleWarnings: maliciousWarnings.length,
      devLogSample: maliciousWarnings.slice(0, 3),
    },
  };

  await fs.writeFile(
    path.resolve(OUTPUT_DIR, 'report.json'),
    JSON.stringify(report, null, 2),
    'utf8'
  );

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
