// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('renderer smoke', () => {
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

    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('loads a sample form via ?sample= query parameter', async ({ page }) => {
    await page.goto('/index.html?sample=samples/simple-contact.form.json');

    await expect(page.locator('#file-name')).toContainText('simple-contact.form.json');
    await expect(page.locator('#empty-state')).toBeHidden();
    await expect(page.locator('#navigation-list')).toBeVisible();
  });
});
