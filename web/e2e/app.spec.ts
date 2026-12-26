import { expect, test } from '@playwright/test';

test('loads, adds a device, and the issue count updates', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('HexDen');
  await expect(page.locator('#grid li')).toHaveCount(6); // the reference build fills the 6U
  await expect(page.locator('#issue-count')).toBeHidden(); // and has no issues

  await page.getByRole('button', { name: 'Add a device' }).click();
  await page.locator('#add-hp-mini').click();

  // a seventh device in a 6U rack: one problem, and a fifth mini PC without a brick place
  await expect(page.locator('#grid li')).toHaveCount(7);
  await expect(page.locator('#issue-count')).toHaveText('1 problem, 1 warning');
  await expect(page).toHaveURL(/\?c=/);

  await page.keyboard.press('Escape'); // close the picker: it sits over the toolbar
  await expect(page.locator('#picker')).toBeHidden();
  await page.locator('#undo').click();
  await expect(page.locator('#issue-count')).toBeHidden();
});

test('edits a U in the inspector, fixes the issue, and drags a U', async ({ page }) => {
  await page.goto('/');
  await page.locator('#cell-0-0').click(); // the bottom U: an HP Mini
  await expect(page.locator('app-inspector h2')).toHaveText('U1 · node-01');

  await page.locator('#ins-backz-2').click(); // a solid cover behind a PC traps its air
  await expect(page.locator('#issue-count')).toHaveText('1 problem');
  await page.locator('app-inspector').getByRole('button', { name: 'Fix' }).click();
  await expect(page.locator('#issue-count')).toBeHidden();

  await page.locator('#ins-back').click();
  await expect(page.locator('#rack-view')).toBeVisible();

  await page.locator('#u-4').dragTo(page.locator('#u-0')); // the switch to the bottom
  await expect(page.locator('#toast')).toContainText('Moved TL-SG108E from U5 to U1');
  await expect(page.locator('#cell-0-0')).toContainText('TL-SG108E');
});

test('offers the model catalogue and the new panels', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Add a device' }).click();
  await expect(page.locator('#add-lite8-poe')).toContainText('163.7 × 99.6 × 31.7 mm');
  await expect(page.locator('#add-drawer')).toBeVisible();
  await page.locator('#picker-q').fill('mikrotik');
  await expect(page.locator('#add-hex')).toBeVisible();
  await expect(page.locator('#add-hp-mini')).toBeHidden();
  await page.keyboard.press('Escape');

  await page.locator('#cell-0-0').click();
  await page.locator('#ins-front').selectOption('fan');
  await expect(page.locator('#cell-0-0')).toContainText('Fan panel');
  await page.locator('#ins-fan-1').click(); // one 92 mm fan: 3U
  await expect(page.locator('#cell-0-0')).toContainText('92 mm');
});

test('the theme button steps auto, light, dark and keeps the choice', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html'),
    btn = page.locator('#theme');
  await expect(btn).toHaveText('Auto');
  await expect(html).not.toHaveAttribute('data-theme');
  await btn.click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await btn.click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark'); // index.html applies it before boot
  await expect(btn).toHaveText('Dark');
  await btn.click();
  await expect(html).not.toHaveAttribute('data-theme');
});

test('the steps split the options, and picking a U goes back to Build', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#step-build')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('#opt-printer')).toBeVisible();
  await expect(page.locator('#opt-top_style')).toHaveCount(0);

  await page.locator('#step-look').click();
  await expect(page.locator('#opt-printer')).toHaveCount(0);
  await expect(page.locator('#logo-file')).toBeAttached();

  await page.locator('#step-print').click();
  await expect(page.locator('#bom')).toBeVisible();
  await expect(page.locator('#parts-count')).toContainText('pieces');
  await expect(page.locator('#status')).toContainText('files');

  await page.getByRole('button', { name: /^U4 front/ }).click();
  await expect(page.locator('#step-build')).toHaveAttribute('aria-current', 'step');
  await page.locator('#step-look').click(); // leaving Build closes the U
  await expect(page.locator('#rack-view')).toBeVisible();
});
