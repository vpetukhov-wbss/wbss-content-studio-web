import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/health/ready', (r) => r.fulfill({ json: { status: 'ready' } }));
});
test('default example renders localized cards, fonts, keyboard and icons', async ({ page }) => {
  await page.goto('/studio/start');
  const label = page.getByLabel('Име на проекта');
  await expect(label).toHaveValue('Как да направите поръчка');
  await label.focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Запази', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('#heading')).toHaveValue('Pick a product');
  await expect(page.locator('.play svg')).toBeVisible();
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('700 18px "Open Sans"', 'Пример');
    })
  ).toBe(true);
  await expect(page.locator('.languages [aria-pressed=true]')).toHaveCSS('color', 'rgb(39, 75, 219)');
  await page.getByText('Дизайн', { exact: true }).click();
  await page.getByText('Мента', { exact: true }).click();
  await expect(page.getByText('Мента', { exact: true })).toHaveAttribute('aria-pressed', 'true');
});
test('narrow deep link, navigation and empty library', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route('**/api/v1/projects', (r) => r.fulfill({ json: [] }));
  await page.goto('/studio/peach');
  await expect(page.getByRole('button', { name: '9:16' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Навигация' }).click();
  const link = page.getByRole('link', { name: 'Моите проекти' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Тук ще се появят вашите видеопроекти')).toBeVisible();
  await page.getByText('Разгледай шаблоните').click();
  await expect(page.locator('.project-tile')).toHaveCount(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
test('failure and retry never invent projects', async ({ page }) => {
  await page.route('**/api/v1/projects', (r) => r.fulfill({ status: 403 }));
  await page.goto('/projects');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.route('**/api/v1/projects', (r) => r.fulfill({ json: [] }));
  await page.getByText('Опитай отново').click();
  await expect(page.getByText('Тук ще се появят вашите видеопроекти')).toBeVisible();
});
test('editing and conflict preserve the exact unsaved text', async ({ page }) => {
  await page.route('**/api/v1/projects/*', (r) => r.fulfill({ status: 409 }));
  await page.goto('/studio/start');
  await page.locator('#heading').fill('Ново заглавие');
  await page.getByRole('button', { name: 'Запази', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('по-нова версия');
  await expect(page.locator('#heading')).toHaveValue('Ново заглавие');
  await page.getByRole('button', { name: 'Дублирай сцената' }).click();
  await expect(page.locator('.tile')).toHaveCount(5);
  await page.getByRole('button', { name: 'Премести надясно' }).click();
  await expect(page.locator('.tile').nth(2)).toHaveAttribute('aria-pressed', 'true');
});
