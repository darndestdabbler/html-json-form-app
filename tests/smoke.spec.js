// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('renderer smoke', () => {
  test('loads with empty state and no console errors', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/index.html');

    await expect(page).toHaveTitle(/Form/);
    await expect(page.locator('#app-name-heading')).toBeVisible();
    await expect(page.locator('#open-button')).toBeVisible();
    await expect(page.locator('#save-button')).toBeDisabled();
    await expect(page.locator('#empty-state')).toBeVisible();

    expect(consoleErrors, consoleErrors.join('\n')).toEqual([]);
  });

  test('loads a sample form via ?sample= query parameter', async ({ page }) => {
    await page.goto('/index.html?sample=samples/simple-contact.form.json');

    await expect(page.locator('#file-name')).toContainText('simple-contact.form.json');
    await expect(page.locator('#empty-state')).toBeHidden();
    await expect(page.locator('#navigation-list')).toBeVisible();
  });
});
