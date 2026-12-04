// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('renderer smoke', () => {
  // A common laptop window: the welcome should fit it without scrolling.
  test.use({ viewport: { width: 1366, height: 768 } });

  test('loads with empty state and no console errors', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/index.html');

    await expect(page).toHaveTitle('Form App');
    await expect(page.locator('#app-name-heading')).toBeVisible();
    await expect(page.locator('#open-button')).toBeVisible();
    await expect(page.locator('#save-button')).toBeDisabled();
    await expect(page.locator('#empty-state')).toBeVisible();
    await expect(
      page.locator('#empty-state').getByRole('heading', { name: 'Welcome to Form App!' })
    ).toBeVisible();
    await expect(
      page.locator('#empty-state').getByRole('link', { name: 'How to write a form' })
    ).toHaveAttribute('href', 'https://github.com/darndestdabbler/html-json-form-app#for-ai-agents');
    // The empty state's text fits inside its own box rather than spilling
    // over the cards above and below it.
    const overflow = await page.locator('#empty-state').evaluate((el) => el.scrollHeight - el.clientHeight);
    expect(overflow).toBeLessThanOrEqual(1);

    // The button and the AI note fit the window, and the status card holds
    // only "No file loaded" until a form is open.
    await expect(page.locator('#empty-open-button')).toBeInViewport();
    await expect(
      page.locator('#empty-state').getByRole('link', { name: 'How to write a form' })
    ).toBeInViewport();
    await expect(page.locator('#status-pill')).toBeHidden();
    await expect(page.locator('#submitted-by-input')).toBeHidden();

    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('loads a sample form via ?sample= query parameter', async ({ page }) => {
    await page.goto('/index.html?sample=samples/simple-contact.form.json');

    await expect(page.locator('#file-name')).toContainText('simple-contact.form.json');
    await expect(page.locator('#empty-state')).toBeHidden();
    await expect(page.locator('#navigation-list')).toBeVisible();
    await expect(page.locator('#status-pill')).toBeVisible();
    await expect(page.locator('#submitted-by-input')).toBeVisible();

    // The top bar is the one place to save and finish: Open Form, Save and
    // Mark Feedback as Complete, with no Print, Export for archive or bottom
    // Save card anywhere on the page.
    const topbar = page.locator('#topbar');
    await expect(topbar.getByRole('button', { name: 'Open Form' })).toBeVisible();
    await expect(topbar.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
    await expect(topbar.getByRole('button', { name: 'Mark Feedback as Complete' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(1);
    await expect(page.getByRole('button', { name: /Print/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Export for archive/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Mark Submitted/ })).toHaveCount(0);
  });
});
